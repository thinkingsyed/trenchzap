import bs58 from 'bs58';
import nacl from 'tweetnacl';

export type SolanaWalletType = 'phantom' | 'solflare' | 'backpack' | 'brave' | 'auto';

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return (
    /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
    (Boolean(navigator.maxTouchPoints && navigator.maxTouchPoints > 1) && /Macintosh/i.test(navigator.userAgent))
  );
}

const PHANTOM_DAPP_SK_KEY = 'phantom_dapp_sk';
const PHANTOM_SESSION_KEY = 'phantom_session_data';

function setAuthStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.warn('[PhantomAuth] LocalStorage setItem failed:', e);
  }
  try {
    sessionStorage.setItem(key, value);
  } catch (e) {
    // ignore
  }
}

function getAuthStorage(key: string): string | null {
  try {
    const val = localStorage.getItem(key);
    if (val) return val;
  } catch (e) {
    // ignore
  }
  try {
    return sessionStorage.getItem(key);
  } catch (e) {
    return null;
  }
}

function removeAuthStorage(key: string) {
  try {
    localStorage.removeItem(key);
  } catch (e) {}
  try {
    sessionStorage.removeItem(key);
  } catch (e) {}
}

/**
 * Initiates Phantom App-Switching on mobile Chrome/Android/iOS.
 * Opens Phantom mobile app for approval and redirects back to Chrome.
 */
export function startPhantomMobileAuth() {
  const dappKeyPair = nacl.box.keyPair();
  setAuthStorage(PHANTOM_DAPP_SK_KEY, bs58.encode(dappKeyPair.secretKey));

  const currentOrigin = window.location.origin;
  const currentPath = window.location.pathname;
  const redirectUrl = `${currentOrigin}${currentPath}?phantom_action=connect`;

  const params = new URLSearchParams({
    dapp_encryption_public_key: bs58.encode(dappKeyPair.publicKey),
    cluster: 'mainnet-beta',
    app_url: currentOrigin,
    redirect_link: redirectUrl
  });

  window.location.href = `https://phantom.app/ul/v1/connect?${params.toString()}`;
}

/**
 * Handle incoming Phantom mobile redirect when returning back to Chrome
 */
export async function handlePhantomMobileCallback(): Promise<{
  handled: boolean;
  status?: 'connecting' | 'signing' | 'success' | 'error';
  sessionToken?: string;
  wallet?: string;
  error?: string;
}> {
  if (typeof window === 'undefined') return { handled: false };

  const urlParams = new URLSearchParams(window.location.search);
  const phantomAction = urlParams.get('phantom_action');
  if (!phantomAction) return { handled: false };

  const errorCode = urlParams.get('errorCode');
  const errorMessage = urlParams.get('errorMessage');
  if (errorCode || errorMessage) {
    removeAuthStorage(PHANTOM_DAPP_SK_KEY);
    removeAuthStorage(PHANTOM_SESSION_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    return {
      handled: true,
      status: 'error',
      error: decodeURIComponent(errorMessage || 'Phantom sign-in was cancelled.')
    };
  }

  const dappSkBase58 = getAuthStorage(PHANTOM_DAPP_SK_KEY);
  if (!dappSkBase58) {
    removeAuthStorage(PHANTOM_DAPP_SK_KEY);
    removeAuthStorage(PHANTOM_SESSION_KEY);
    window.history.replaceState({}, document.title, window.location.pathname);
    return {
      handled: true,
      status: 'error',
      error: 'Sign-in session expired or was opened in a different browser window. Please tap Connect again.'
    };
  }

  const dappSecretKey = bs58.decode(dappSkBase58);

  // STEP 1: Connect Response from Phantom -> Request challenge & Trigger SignMessage
  if (phantomAction === 'connect') {
    const phantomPubKeyBase58 = urlParams.get('phantom_encryption_public_key');
    const nonceBase58 = urlParams.get('nonce');
    const dataBase58 = urlParams.get('data');

    if (!phantomPubKeyBase58 || !nonceBase58 || !dataBase58) {
      removeAuthStorage(PHANTOM_DAPP_SK_KEY);
      removeAuthStorage(PHANTOM_SESSION_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);
      return { handled: true, status: 'error', error: 'Invalid response from Phantom app.' };
    }

    try {
      const phantomPubKey = bs58.decode(phantomPubKeyBase58);
      const nonce = bs58.decode(nonceBase58);
      const encryptedData = bs58.decode(dataBase58);

      const sharedSecret = nacl.box.before(phantomPubKey, dappSecretKey);
      const decrypted = nacl.box.open.after(encryptedData, nonce, sharedSecret);
      if (!decrypted) {
        throw new Error('Failed to decrypt connection payload from Phantom.');
      }

      const connectPayload = JSON.parse(new TextDecoder().decode(decrypted));
      const walletAddress = connectPayload.public_key;
      const phantomSession = connectPayload.session;

      if (!walletAddress || !phantomSession) {
        throw new Error('Missing wallet address or session from Phantom.');
      }

      // Request SIWS Challenge Nonce from server
      const challengeRes = await fetch('/api/auth/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet: walletAddress })
      });

      if (!challengeRes.ok) {
        const errData = ((await challengeRes.json().catch(() => ({}))) as any) || {};
        throw new Error(errData.error || 'Failed to request challenge nonce from server.');
      }

      const challengeJson = (await challengeRes.json()) as any;
      const challenge = challengeJson?.challenge;
      if (!challenge || !challenge.message || !challenge.nonce) {
        throw new Error('Invalid challenge nonce received.');
      }

      // Save state before redirecting to Phantom signMessage
      setAuthStorage(
        PHANTOM_SESSION_KEY,
        JSON.stringify({
          wallet: walletAddress,
          phantomSession,
          sharedSecret: bs58.encode(sharedSecret),
          challengeNonce: challenge.nonce
        })
      );

      // Encrypt signMessage payload
      const msgPayload = {
        message: bs58.encode(new TextEncoder().encode(challenge.message)),
        session: phantomSession
      };

      const signNonce = nacl.randomBytes(24);
      const signEncrypted = nacl.box.after(
        new TextEncoder().encode(JSON.stringify(msgPayload)),
        signNonce,
        sharedSecret
      );

      const currentOrigin = window.location.origin;
      const currentPath = window.location.pathname;
      const redirectUrl = `${currentOrigin}${currentPath}?phantom_action=signMessage`;

      const signParams = new URLSearchParams({
        dapp_encryption_public_key: bs58.encode(nacl.box.keyPair.fromSecretKey(dappSecretKey).publicKey),
        nonce: bs58.encode(signNonce),
        payload: bs58.encode(signEncrypted),
        redirect_link: redirectUrl
      });

      window.location.href = `https://phantom.app/ul/v1/signMessage?${signParams.toString()}`;
      return { handled: true, status: 'signing' };
    } catch (err: any) {
      removeAuthStorage(PHANTOM_DAPP_SK_KEY);
      removeAuthStorage(PHANTOM_SESSION_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);
      return { handled: true, status: 'error', error: err.message || 'Failed to decrypt Phantom response.' };
    }
  }

  // STEP 2: SignMessage Response from Phantom -> Verify on Server
  if (phantomAction === 'signMessage') {
    const nonceBase58 = urlParams.get('nonce');
    const dataBase58 = urlParams.get('data');

    const sessionDataRaw = getAuthStorage(PHANTOM_SESSION_KEY);
    if (!sessionDataRaw || !nonceBase58 || !dataBase58) {
      removeAuthStorage(PHANTOM_DAPP_SK_KEY);
      removeAuthStorage(PHANTOM_SESSION_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);
      return { handled: true, status: 'error', error: 'Missing signature response from Phantom.' };
    }

    try {
      const sessionData = JSON.parse(sessionDataRaw);
      const sharedSecret = bs58.decode(sessionData.sharedSecret);
      const nonce = bs58.decode(nonceBase58);
      const encryptedData = bs58.decode(dataBase58);

      const decrypted = nacl.box.open.after(encryptedData, nonce, sharedSecret);
      if (!decrypted) {
        throw new Error('Failed to decrypt signature payload from Phantom.');
      }

      const signPayload = JSON.parse(new TextDecoder().decode(decrypted));
      const signature = signPayload.signature;

      // Verify signature on server
      const verifyRes = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          wallet: sessionData.wallet,
          signature,
          nonce: sessionData.challengeNonce
        })
      });

      if (!verifyRes.ok) {
        const errData = ((await verifyRes.json().catch(() => ({}))) as any) || {};
        throw new Error(errData.error || 'Server signature verification failed.');
      }

      const verifyData = (await verifyRes.json()) as any;
      if (!verifyData.success || !verifyData.sessionToken) {
        throw new Error(verifyData.error || 'Verification rejected by server.');
      }

      // Cleanup on successful authentication
      removeAuthStorage(PHANTOM_DAPP_SK_KEY);
      removeAuthStorage(PHANTOM_SESSION_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);

      return {
        handled: true,
        status: 'success',
        sessionToken: verifyData.sessionToken,
        wallet: verifyData.wallet || sessionData.wallet
      };
    } catch (err: any) {
      removeAuthStorage(PHANTOM_DAPP_SK_KEY);
      removeAuthStorage(PHANTOM_SESSION_KEY);
      window.history.replaceState({}, document.title, window.location.pathname);
      return { handled: true, status: 'error', error: err.message || 'Signature verification failed.' };
    }
  }

  return { handled: false };
}

export interface SolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  isBackpack?: boolean;
  isBraveWallet?: boolean;
  publicKey?: {
    toString(): string;
    toBytes(): Uint8Array;
  };
  connect(options?: { onlyIfTrusted?: boolean }): Promise<{ publicKey: { toString(): string } }>;
  disconnect(): Promise<void>;
  signMessage(message: Uint8Array, display?: 'utf8' | 'hex'): Promise<{ signature: Uint8Array } | Uint8Array>;
  on?(event: string, handler: (...args: any[]) => void): void;
  removeListener?(event: string, handler: (...args: any[]) => void): void;
}

/**
 * Detect available Solana wallet provider
 */
export function getSolanaProvider(walletType: SolanaWalletType = 'auto'): SolanaProvider | null {
  if (typeof window === 'undefined') return null;

  const w = window as any;

  if (walletType === 'phantom') {
    if (w.phantom?.solana?.isPhantom) return w.phantom.solana;
    if (w.solana?.isPhantom) return w.solana;
  }

  if (walletType === 'solflare') {
    if (w.solflare?.isSolflare) return w.solflare;
  }

  if (walletType === 'backpack') {
    if (w.backpack?.isBackpack) return w.backpack;
  }

  if (walletType === 'brave') {
    if (w.braveSolana) return w.braveSolana;
    if (w.solana?.isBraveWallet) return w.solana;
  }

  // Auto-detect standard Solana providers in priority order
  if (w.phantom?.solana?.isPhantom) return w.phantom.solana;
  if (w.solflare?.isSolflare) return w.solflare;
  if (w.backpack?.isBackpack) return w.backpack;
  if (w.braveSolana) return w.braveSolana;
  if (w.solana?.isBraveWallet) return w.solana;
  if (w.solana) return w.solana;

  return null;
}

/**
 * Check if a specific wallet extension is detected
 */
export function isWalletInstalled(walletType: SolanaWalletType): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  if (walletType === 'phantom') return Boolean(w.phantom?.solana?.isPhantom || w.solana?.isPhantom);
  if (walletType === 'solflare') return Boolean(w.solflare?.isSolflare);
  if (walletType === 'backpack') return Boolean(w.backpack?.isBackpack);
  if (walletType === 'brave') return Boolean(w.braveSolana || w.solana?.isBraveWallet);
  return Boolean(w.phantom?.solana || w.solflare || w.backpack || w.braveSolana || w.solana);
}

/**
 * Connect to a Solana wallet and return the base58 public key string
 */
export async function connectWallet(walletType: SolanaWalletType = 'auto'): Promise<{ provider: SolanaProvider; address: string }> {
  const provider = getSolanaProvider(walletType);

  if (!provider) {
    if (isMobileDevice()) {
      startPhantomMobileAuth();
      throw new Error('Connecting with Phantom mobile app...');
    }

    const names: Record<SolanaWalletType, string> = {
      phantom: 'Phantom',
      solflare: 'Solflare',
      backpack: 'Backpack',
      brave: 'Brave Wallet',
      auto: 'a Solana wallet'
    };
    throw new Error(
      `No Solana wallet extension found. Please install ${
        names[walletType] || 'a Solana wallet'
      } extension.`
    );
  }

  try {
    const res = await provider.connect();
    const address = res?.publicKey?.toString() || provider.publicKey?.toString();
    if (!address) {
      throw new Error('Failed to retrieve wallet public key.');
    }
    return { provider, address };
  } catch (err: any) {
    if (err?.code === 4001 || err?.message?.includes('User rejected')) {
      throw new Error('Connection request was cancelled by user.');
    }
    throw new Error(err.message || 'Failed to connect Solana wallet.');
  }
}

/**
 * Sign a SIWS challenge message with the connected Solana wallet
 */
export async function signMessageDetached(provider: SolanaProvider, messageText: string): Promise<string> {
  try {
    const messageBytes = new TextEncoder().encode(messageText);
    const signResult = await provider.signMessage(messageBytes, 'utf8');

    let signatureBytes: Uint8Array;
    if (signResult instanceof Uint8Array) {
      signatureBytes = signResult;
    } else if (signResult && (signResult as any).signature instanceof Uint8Array) {
      signatureBytes = (signResult as any).signature;
    } else if (signResult && Array.isArray((signResult as any).signature)) {
      signatureBytes = new Uint8Array((signResult as any).signature);
    } else {
      throw new Error('Unexpected signature format returned by Solana wallet.');
    }

    return bs58.encode(signatureBytes);
  } catch (err: any) {
    if (err?.code === 4001 || err?.message?.includes('User rejected')) {
      throw new Error('Signature request was rejected by user.');
    }
    throw new Error(err.message || 'Failed to sign message with wallet.');
  }
}
