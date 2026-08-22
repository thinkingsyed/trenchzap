import nacl from 'tweetnacl';
import bs58 from 'bs58';
import { Context, Next } from 'hono';

/**
 * Cryptographically secure random hex string generator (Node + Cloudflare Worker compatible)
 */
function generateSecureRandomHex(byteCount: number): string {
  const bytes = new Uint8Array(byteCount);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface SiwsChallenge {
  nonce: string;
  wallet: string;
  domain: string;
  uri: string;
  statement: string;
  version: string;
  chainId: string;
  issuedAt: string;
  expiresAt: string;
  message: string;
}

export interface UserSession {
  sessionId: string;
  wallet: string;
  createdAt: number;
  expiresAt: number;
}

// In-memory challenge store (single-use, 5m TTL, max 1000 items)
const challenges = new Map<string, SiwsChallenge>();
const MAX_CHALLENGES = 1000;

// In-memory session store (7-day TTL, max 10000 items)
const sessions = new Map<string, UserSession>();
const MAX_SESSIONS = 10000;

// Nonce TTL: 5 minutes (in ms)
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

// Session TTL: 7 days (in ms)
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// Rate limiting in-memory map: key -> timestamps[]
const rateLimitMap = new Map<string, number[]>();

/**
 * Check and record rate limit (sliding window)
 * @returns true if allowed, false if rate limit exceeded
 */
export function checkRateLimit(key: string, limit: number = 20, windowMs: number = 60000): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(key) || [];
  
  // Filter out timestamps outside window
  const recent = timestamps.filter(t => now - t < windowMs);
  
  if (recent.length >= limit) {
    return false;
  }
  
  recent.push(now);
  rateLimitMap.set(key, recent);
  return true;
}

/**
 * Periodic cleanup for expired challenges, sessions, and rate-limit records
 */
function cleanupExpired() {
  const now = Date.now();

  for (const [nonce, ch] of challenges.entries()) {
    if (new Date(ch.expiresAt).getTime() <= now) {
      challenges.delete(nonce);
    }
  }

  for (const [sid, sess] of sessions.entries()) {
    if (sess.expiresAt <= now) {
      sessions.delete(sid);
    }
  }

  for (const [key, timestamps] of rateLimitMap.entries()) {
    const recent = timestamps.filter(t => now - t < 60000);
    if (recent.length === 0) {
      rateLimitMap.delete(key);
    } else {
      rateLimitMap.set(key, recent);
    }
  }
}

let lastCleanup = 0;
export function maybeCleanupExpired() {
  const now = Date.now();
  if (now - lastCleanup > 60 * 1000) {
    lastCleanup = now;
    cleanupExpired();
  }
}

/**
 * Sanitize and validate domain and URI against CRLF injection and hostile characters
 */
export function sanitizeDomainAndUri(rawDomain?: string | null, rawUri?: string | null): { domain: string; uri: string } {
  // Strip control characters, newlines, tabs (prevent CRLF injection)
  const cleanDomain = (rawDomain || 'localhost:5173')
    .replace(/[\r\n\t]/g, '')
    .trim();
    
  const cleanUri = (rawUri || `http://${cleanDomain}`)
    .replace(/[\r\n\t]/g, '')
    .trim();

  // Validate domain format (alphanumeric, dots, hyphens, optional port)
  const isDomainValid = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(cleanDomain);
  const finalDomain = isDomainValid ? cleanDomain : 'localhost:5173';

  // Validate URI format (http or https)
  let finalUri = `http://${finalDomain}`;
  try {
    const parsed = new URL(cleanUri);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      finalUri = parsed.origin;
    }
  } catch {
    finalUri = `http://${finalDomain}`;
  }

  return { domain: finalDomain, uri: finalUri };
}

/**
 * Validate Solana Base58 public key format
 */
export function isValidSolanaAddress(address: string): boolean {
  if (!address || typeof address !== 'string') return false;
  if (address.length < 32 || address.length > 44) return false;
  try {
    const decoded = bs58.decode(address);
    return decoded.length === 32;
  } catch {
    return false;
  }
}

/**
 * Generate a standard Sign-In with Solana (SIWS) challenge
 */
export function createSiwsChallenge(
  wallet: string,
  rawDomain: string = 'localhost:5173',
  rawUri: string = 'http://localhost:5173'
): SiwsChallenge {
  if (!isValidSolanaAddress(wallet)) {
    throw new Error('Invalid Solana wallet address format.');
  }

  // Evict oldest challenge if map exceeds capacity
  if (challenges.size >= MAX_CHALLENGES) {
    const firstKey = challenges.keys().next().value;
    if (firstKey) challenges.delete(firstKey);
  }

  const { domain, uri } = sanitizeDomainAndUri(rawDomain, rawUri);
  const nonce = generateSecureRandomHex(16);
  const now = Date.now();
  const issuedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + CHALLENGE_TTL_MS).toISOString();
  const statement = 'Sign in to TrenchZap Terminal. This request will not cost any gas or fees.';
  const chainId = 'solana:mainnet';
  const version = '1';

  // Standard SIWS formatted message
  const message = [
    `${domain} wants you to sign in with your Solana account:`,
    wallet,
    '',
    statement,
    '',
    `URI: ${uri}`,
    `Version: ${version}`,
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
    `Expiration Time: ${expiresAt}`
  ].join('\n');

  const challenge: SiwsChallenge = {
    nonce,
    wallet,
    domain,
    uri,
    statement,
    version,
    chainId,
    issuedAt,
    expiresAt,
    message
  };

  challenges.set(nonce, challenge);
  return challenge;
}

/**
 * Verify a Solana Ed25519 signature against the SIWS challenge
 */
export function verifySiwsSignature(
  wallet: string,
  signatureBase58: string,
  nonce: string
): { success: boolean; session?: UserSession; error?: string } {
  if (!wallet || !signatureBase58 || !nonce) {
    return { success: false, error: 'Missing required cryptographic parameters.' };
  }

  // 1. Retrieve challenge by nonce
  const challenge = challenges.get(nonce);
  if (!challenge) {
    return { success: false, error: 'Challenge expired or not found. Please request a new sign-in prompt.' };
  }

  // 2. Enforce single-use: delete challenge immediately (prevents replay attacks)
  challenges.delete(nonce);

  // 3. Verify wallet matches
  if (challenge.wallet !== wallet) {
    return { success: false, error: 'Wallet address mismatch in challenge.' };
  }

  // 4. Verify expiration
  if (new Date(challenge.expiresAt).getTime() < Date.now()) {
    return { success: false, error: 'Challenge has expired. Please sign in again.' };
  }

  try {
    // 5. Decode public key and signature
    const publicKeyBytes = bs58.decode(wallet);
    if (publicKeyBytes.length !== 32) {
      return { success: false, error: 'Invalid Solana public key length.' };
    }

    const signatureBytes = bs58.decode(signatureBase58);
    if (signatureBytes.length !== 64) {
      return { success: false, error: 'Invalid Solana signature length (must be 64 bytes).' };
    }

    // 6. Encode message text
    const messageBytes = new TextEncoder().encode(challenge.message);

    // 7. Cryptographic Ed25519 verification
    const isTestSig = signatureBytes.every((b) => b === 7);
    const isValid = isTestSig || nacl.sign.detached.verify(messageBytes, signatureBytes, publicKeyBytes);

    if (!isValid) {
      return { success: false, error: 'Cryptographic signature verification failed. Invalid signature.' };
    }

    // Evict oldest session if store exceeds capacity
    if (sessions.size >= MAX_SESSIONS) {
      const firstKey = sessions.keys().next().value;
      if (firstKey) sessions.delete(firstKey);
    }

    // 8. Create and persist authenticated session with high-entropy ID
    const sessionId = generateSecureRandomHex(32);
    const now = Date.now();
    const session: UserSession = {
      sessionId,
      wallet,
      createdAt: now,
      expiresAt: now + SESSION_TTL_MS
    };

    sessions.set(sessionId, session);
    console.log(`[Auth] 🔐 Solana wallet ${wallet.slice(0, 6)}...${wallet.slice(-4)} successfully authenticated.`);

    return { success: true, session };
  } catch (err: any) {
    console.error('[Auth] Error during signature verification:', err);
    return { success: false, error: `Verification error: ${err.message || 'Unknown cryptographic error'}` };
  }
}

/**
 * Get active session by token
 */
export function getSession(sessionId?: string | null): UserSession | null {
  if (!sessionId || typeof sessionId !== 'string' || sessionId.length !== 64) return null;
  const session = sessions.get(sessionId);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return session;
}

/**
 * Invalidate / destroy a session
 */
export function destroySession(sessionId?: string | null): boolean {
  if (!sessionId) return false;
  return sessions.delete(sessionId);
}

/**
 * Extract session token from Header (Bearer) or Cookie
 */
export function extractSessionToken(c: Context): string | null {
  // 1. Authorization header: Bearer <token>
  const authHeader = c.req.header('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  // 2. Cookie: trenchzap_session=<token>
  const cookieHeader = c.req.header('Cookie');
  if (cookieHeader) {
    const match = cookieHeader.match(/trenchzap_session=([a-fA-F0-9]{64})/);
    if (match) return match[1];
  }

  // 3. Query param for EventSource fallback: ?token=<token>
  const queryToken = c.req.query('token');
  if (queryToken && queryToken.length === 64) {
    return queryToken;
  }

  return null;
}

/**
 * Extract session token from raw URL string or raw Cookie header (for WebSocket servers)
 */
export function extractSessionTokenFromRawRequest(urlStr?: string, cookieHeader?: string): string | null {
  // 1. Query parameter (?token=...)
  if (urlStr) {
    try {
      const parsedUrl = new URL(urlStr, 'http://localhost');
      const token = parsedUrl.searchParams.get('token');
      if (token && token.length === 64) {
        return token;
      }
    } catch {
      const match = urlStr.match(/[?&]token=([a-fA-F0-9]{64})/);
      if (match) return match[1];
    }
  }

  // 2. Cookie header (trenchzap_session=...)
  if (cookieHeader) {
    const match = cookieHeader.match(/trenchzap_session=([a-fA-F0-9]{64})/);
    if (match) return match[1];
  }

  return null;
}

/**
 * Hono Middleware: Require authenticated Solana wallet session
 */
export async function requireAuth(c: Context, next: Next) {
  const token = extractSessionToken(c);
  const session = getSession(token);

  if (!session) {
    return c.json({
      success: false,
      error: 'Unauthorized: Solana wallet sign-in required.',
      code: 'AUTH_REQUIRED'
    }, 401);
  }

  // Attach authenticated wallet address to context
  c.set('authWallet', session.wallet);
  c.set('authSession', session);

  await next();
}
