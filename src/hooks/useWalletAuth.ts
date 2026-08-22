import { useState, useEffect, useCallback } from 'react';
import {
  SolanaWalletType,
  connectWallet,
  signMessageDetached,
  getSolanaProvider,
  handlePhantomMobileCallback
} from '../utils/solana-wallet';

const AUTH_TOKEN_KEY = 'trenchzap_auth_token';

export type AuthStep = 'idle' | 'connecting' | 'signing' | 'verifying' | 'success' | 'error';

export interface WalletAuthState {
  isAuthenticated: boolean;
  walletAddress: string | null;
  sessionToken: string | null;
  isLoading: boolean;
  isCheckingAuth: boolean;
  authError: string | null;
  step: AuthStep;
  signInWithSolana: (walletType?: SolanaWalletType) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export function useWalletAuth(): WalletAuthState {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [walletAddress, setWalletAddress] = useState<string | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [step, setStep] = useState<AuthStep>('idle');

  // Check existing session on mount & handle Phantom Mobile redirects
  useEffect(() => {
    let isMounted = true;

    async function checkAuth() {
      // 1. Check for incoming Phantom Mobile redirect callback
      try {
        const mobileRes = await handlePhantomMobileCallback();
        if (mobileRes.handled) {
          if (mobileRes.status === 'signing') {
            if (isMounted) {
              setIsLoading(true);
              setStep('signing');
            }
            return;
          }
          if (mobileRes.status === 'success' && mobileRes.sessionToken && mobileRes.wallet) {
            localStorage.setItem(AUTH_TOKEN_KEY, mobileRes.sessionToken);
            if (isMounted) {
              setIsAuthenticated(true);
              setWalletAddress(mobileRes.wallet);
              setSessionToken(mobileRes.sessionToken);
              setStep('success');
              setIsLoading(false);
              setIsCheckingAuth(false);
            }
            return;
          }
          if (mobileRes.status === 'error' && mobileRes.error) {
            if (isMounted) {
              setAuthError(mobileRes.error);
              setStep('error');
              setIsLoading(false);
              setIsCheckingAuth(false);
            }
            return;
          }
        }
      } catch (e: any) {
        console.warn('[useWalletAuth] Mobile callback error:', e);
      }

      // 2. Check existing session
      try {
        const savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
        const headers: Record<string, string> = {};
        if (savedToken) {
          headers['Authorization'] = `Bearer ${savedToken}`;
        }

        const res = await fetch('/api/auth/me', {
          method: 'GET',
          headers,
          credentials: 'include'
        });

        if (res.ok) {
          const data = (await res.json()) as any;
          if (isMounted && data.authenticated && data.wallet) {
            setIsAuthenticated(true);
            setWalletAddress(data.wallet);
            setSessionToken(savedToken || null);
            setStep('success');
          } else {
            if (isMounted) {
              setIsAuthenticated(false);
              setWalletAddress(null);
              setSessionToken(null);
              localStorage.removeItem(AUTH_TOKEN_KEY);
            }
          }
        }
      } catch (err) {
        console.warn('[useWalletAuth] Session check failed:', err);
      } finally {
        if (isMounted) {
          setIsCheckingAuth(false);
        }
      }
    }

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * Initiate Sign-In with Solana (SIWS) challenge-response flow
   */
  const signInWithSolana = useCallback(async (walletType: SolanaWalletType = 'auto'): Promise<boolean> => {
    setIsLoading(true);
    setAuthError(null);
    setStep('connecting');

    try {
      // 1. Connect Solana Wallet
      const { provider, address } = await connectWallet(walletType);
      setWalletAddress(address);

      // 2. Request SIWS Challenge Nonce from Server
      setStep('signing');
      const challengeRes = await fetch('/api/auth/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet: address })
      });

      if (!challengeRes.ok) {
        const errData = ((await challengeRes.json().catch(() => ({}))) as any) || {};
        throw new Error(errData.error || 'Failed to request challenge nonce from server.');
      }

      const challengeJson = (await challengeRes.json()) as any;
      const challenge = challengeJson?.challenge;
      if (!challenge || !challenge.message || !challenge.nonce) {
        throw new Error('Invalid challenge response received from server.');
      }

      // 3. Prompt user's Solana Wallet to sign the SIWS message (Detached Ed25519)
      const signatureBase58 = await signMessageDetached(provider, challenge.message);

      // 4. Send signature to server for cryptographic Ed25519 verification
      setStep('verifying');
      const verifyRes = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          wallet: address,
          signature: signatureBase58,
          nonce: challenge.nonce
        })
      });

      if (!verifyRes.ok) {
        const errData = ((await verifyRes.json().catch(() => ({}))) as any) || {};
        throw new Error(errData.error || 'Cryptographic verification failed.');
      }

      const verifyData = (await verifyRes.json()) as any;
      if (!verifyData.success || !verifyData.sessionToken) {
        throw new Error(verifyData.error || 'Authentication rejected by server.');
      }

      // 5. Authentication Successful
      const token = verifyData.sessionToken;
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      setSessionToken(token);
      setIsAuthenticated(true);
      setWalletAddress(verifyData.wallet || address);
      setStep('success');
      setIsLoading(false);

      return true;
    } catch (err: any) {
      if (err?.message?.includes('Connecting with Phantom mobile app')) {
        // Redirecting to Phantom mobile app, keep loading indicator active
        return false;
      }
      console.error('[useWalletAuth] Sign-in error:', err);
      setAuthError(err.message || 'Failed to complete wallet sign-in.');
      setStep('error');
      setIsLoading(false);
      return false;
    }
  }, []);

  /**
   * Log out and terminate session
   */
  const logout = useCallback(async () => {
    try {
      const savedToken = localStorage.getItem(AUTH_TOKEN_KEY);
      const headers: Record<string, string> = {};
      if (savedToken) {
        headers['Authorization'] = `Bearer ${savedToken}`;
      }

      await fetch('/api/auth/logout', {
        method: 'POST',
        headers,
        credentials: 'include'
      });
    } catch (err) {
      console.warn('[useWalletAuth] Logout error:', err);
    } finally {
      // Disconnect provider if active
      const provider = getSolanaProvider('auto');
      provider?.disconnect?.().catch(() => {});

      localStorage.removeItem(AUTH_TOKEN_KEY);
      setIsAuthenticated(false);
      setWalletAddress(null);
      setSessionToken(null);
      setStep('idle');
      setAuthError(null);
    }
  }, []);

  const clearError = useCallback(() => {
    setAuthError(null);
    setStep('idle');
  }, []);

  return {
    isAuthenticated,
    walletAddress,
    sessionToken,
    isLoading,
    isCheckingAuth,
    authError,
    step,
    signInWithSolana,
    logout,
    clearError
  };
}
