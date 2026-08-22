import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { globalPipeline } from './pipeline';
import { SocketMessage } from './types';
import {
  createSiwsChallenge,
  verifySiwsSignature,
  getSession,
  destroySession,
  extractSessionToken,
  requireAuth,
  checkRateLimit,
  isValidSolanaAddress
} from './auth';

export const app = new Hono<{ Bindings: any }>();

// ==========================================
// 1. SECURITY HEADERS MIDDLEWARE
// ==========================================
app.use('*', async (c, next) => {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('X-XSS-Protection', '1; mode=block');
});

// ==========================================
// 2. HARDENED CORS CONFIGURATION
// ==========================================
function isOriginAllowed(origin: string, host: string): boolean {
  if (!origin) return true;
  if (
    origin.includes('localhost') ||
    origin.includes('127.0.0.1') ||
    origin.endsWith('.workers.dev') ||
    origin.endsWith('.pages.dev')
  ) {
    return true;
  }
  try {
    const originUrl = new URL(origin);
    if (host && (originUrl.host === host || originUrl.hostname === host)) {
      return true;
    }
  } catch {}
  return false;
}

app.use('*', async (c, next) => {
  const origin = c.req.header('Origin') || '';
  const host = c.req.header('Host') || '';
  const allowed = isOriginAllowed(origin, host);

  if (c.req.method === 'OPTIONS') {
    c.header('Access-Control-Allow-Origin', allowed ? origin || '*' : '*');
    c.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    c.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie');
    c.header('Access-Control-Allow-Credentials', 'true');
    c.header('Access-Control-Max-Age', '86400');
    return new Response(null, { status: 204 });
  }

  if (origin && allowed) {
    c.header('Access-Control-Allow-Origin', origin);
    c.header('Access-Control-Allow-Credentials', 'true');
  }

  await next();
});

// Public Health Check
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', time: new Date().toISOString(), app: 'TRENCHZAP', network: 'solana' });
});

// ==========================================
// 3. SOLANA WALLET AUTHENTICATION (SIWS)
// ==========================================

/**
 * 1. Request SIWS Challenge Nonce (Rate-limited & sanitized)
 */
app.post('/api/auth/challenge', async (c) => {
  try {
    // Rate limit by client IP (max 20 per min)
    const clientIp = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'local-client';
    if (!checkRateLimit(`challenge_ip_${clientIp}`, 20, 60000)) {
      return c.json({ success: false, error: 'Too many challenge requests. Please slow down.' }, 429);
    }

    const body = await c.req.json();
    const wallet = body?.wallet;

    if (!wallet || !isValidSolanaAddress(wallet)) {
      return c.json({ success: false, error: 'Invalid Solana wallet address format.' }, 400);
    }

    // Rate limit per wallet (max 5 per min)
    if (!checkRateLimit(`challenge_wallet_${wallet}`, 5, 60000)) {
      return c.json({ success: false, error: 'Too many challenge requests for this wallet. Please wait a moment.' }, 429);
    }

    const host = c.req.header('host') || 'localhost:5173';
    const origin = c.req.header('origin') || `http://${host}`;

    const challenge = createSiwsChallenge(wallet, host, origin);

    return c.json({
      success: true,
      challenge: {
        nonce: challenge.nonce,
        wallet: challenge.wallet,
        statement: challenge.statement,
        issuedAt: challenge.issuedAt,
        expiresAt: challenge.expiresAt,
        chainId: challenge.chainId,
        message: challenge.message
      }
    });
  } catch (err: any) {
    console.error('[Auth] Challenge error:', err);
    return c.json({ success: false, error: 'Failed to generate sign-in challenge.' }, 500);
  }
});

/**
 * 2. Verify Cryptographic Solana Ed25519 Signature
 */
app.post('/api/auth/verify', async (c) => {
  try {
    const clientIp = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || 'local-client';
    if (!checkRateLimit(`verify_ip_${clientIp}`, 30, 60000)) {
      return c.json({ success: false, error: 'Too many verification attempts. Please wait.' }, 429);
    }

    const body = await c.req.json();
    const { wallet, signature, nonce } = body || {};

    if (!wallet || !signature || !nonce) {
      return c.json({ success: false, error: 'Missing required parameters (wallet, signature, nonce).' }, 400);
    }

    if (!isValidSolanaAddress(wallet)) {
      return c.json({ success: false, error: 'Invalid Solana wallet address format.' }, 400);
    }

    const result = verifySiwsSignature(wallet, signature, nonce);

    if (!result.success || !result.session) {
      return c.json({ success: false, error: result.error || 'Authentication failed.' }, 403);
    }

    const session = result.session;
    const isHttps = c.req.header('x-forwarded-proto') === 'https';

    // Set secure HttpOnly session cookie
    c.header(
      'Set-Cookie',
      `trenchzap_session=${session.sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${isHttps ? '; Secure' : ''}`
    );

    return c.json({
      success: true,
      sessionToken: session.sessionId,
      wallet: session.wallet,
      expiresAt: session.expiresAt,
      network: 'solana'
    });
  } catch (err: any) {
    console.error('[Auth] Verify error:', err);
    return c.json({ success: false, error: 'Internal verification failure.' }, 500);
  }
});

/**
 * 3. Get Current Authenticated Wallet Profile
 */
app.get('/api/auth/me', (c) => {
  const token = extractSessionToken(c);
  const session = getSession(token);

  if (!session) {
    return c.json({ success: true, authenticated: false, wallet: null });
  }

  return c.json({
    success: true,
    authenticated: true,
    wallet: session.wallet,
    expiresAt: session.expiresAt,
    network: 'solana'
  });
});

/**
 * 4. Sign Out / Logout
 */
app.post('/api/auth/logout', (c) => {
  const token = extractSessionToken(c);
  if (token) {
    destroySession(token);
  }

  // Clear cookie
  c.header('Set-Cookie', 'trenchzap_session=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax');

  return c.json({ success: true, message: 'Logged out successfully.' });
});

// ==========================================
// 4. PROTECTED APPLICATION API ENDPOINTS
// ==========================================

// Get all tokens (Protected)
app.get('/api/tokens', requireAuth, async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  const startParam = c.req.query('start');
  const endParam = c.req.query('end');
  const start = startParam ? Number(startParam) : undefined;
  const end = endParam ? Number(endParam) : undefined;
  const tokens = globalPipeline.getTokens(start, end);
  return c.json({ success: true, count: tokens.length, tokens });
});

// Get specific token by mint (Protected & Validated)
app.get('/api/tokens/:mint', requireAuth, async (c) => {
  const mint = c.req.param('mint');
  if (!mint || !isValidSolanaAddress(mint)) {
    return c.json({ success: false, error: 'Invalid Solana token mint address format.' }, 400);
  }

  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }

  const token = globalPipeline.getToken(mint);
  if (!token) {
    return c.json({ success: false, error: 'Token not found' }, 404);
  }
  return c.json({ success: true, token });
});

// Refresh ATH market cap for all tokens via token metadata API endpoint
app.post('/api/tokens/refresh-ath', async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  const tokens = await globalPipeline.refreshAthMarketCaps();
  return c.json({ success: true, count: tokens.length, tokens });
});

app.get('/api/tokens/refresh-ath', async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  const tokens = await globalPipeline.refreshAthMarketCaps();
  return c.json({ success: true, count: tokens.length, tokens });
});

// Get stats (Protected)
app.get('/api/stats', requireAuth, async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  const stats = globalPipeline.getStats();
  return c.json({ success: true, stats });
});

// Wipe database / reset tokens
app.post('/api/reset', async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  globalPipeline.clearTokens();
  return c.json({ success: true, message: 'Database wiped clean. Starting fresh.' });
});

app.delete('/api/tokens', async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  globalPipeline.clearTokens();
  return c.json({ success: true, message: 'Tokens deleted. Clean database ready.' });
});

// WebSocket upgrade endpoint
app.all('/api/ws', async (c) => {
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }
  return c.json({ error: 'WebSocket proxy only available in Durable Object mode' }, 400);
});

// Server-Sent Events (SSE) stream endpoint for real-time live feed (Protected)
app.get('/api/stream', async (c) => {
  const token = extractSessionToken(c);
  const session = getSession(token);

  if (!session) {
    return c.json({
      success: false,
      error: 'Unauthorized: Solana wallet sign-in required.',
      code: 'AUTH_REQUIRED'
    }, 401);
  }

  // Forward directly to Durable Object singleton on Cloudflare
  if (c.env?.PUMP_LISTENER) {
    const id = c.env.PUMP_LISTENER.idFromName('singleton-pump-listener');
    const stub = c.env.PUMP_LISTENER.get(id);
    return stub.fetch(c.req.raw);
  }

  // Fallback for local Node dev server
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  const sendEvent = (msg: SocketMessage) => {
    try {
      const payload = `data: ${JSON.stringify(msg)}\n\n`;
      writer.write(encoder.encode(payload));
    } catch (err) {
      console.warn('[SSE] Write error:', err);
    }
  };

  // Subscribe to pipeline events
  globalPipeline.subscribe(sendEvent);

  // Send periodic keep-alive ping every 15s
  const pingInterval = setInterval(() => {
    try {
      writer.write(encoder.encode(`: ping\n\n`));
    } catch {
      clearInterval(pingInterval);
    }
  }, 15000);

  c.req.raw.signal.addEventListener('abort', () => {
    clearInterval(pingInterval);
    globalPipeline.unsubscribe(sendEvent);
    writer.close().catch(() => {});
  });

  return new Response(readable, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no'
    }
  });
});

export { PumpListenerDO } from './worker';

export default {
  async fetch(request: Request, env: any, ctx: any): Promise<Response> {
    const url = new URL(request.url);

    // Serve API routes through Hono app
    if (url.pathname.startsWith('/api')) {
      return app.fetch(request, env, ctx);
    }

    // Serve frontend static assets from Cloudflare Assets
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return app.fetch(request, env, ctx);
  },

  /**
   * Cloudflare Cron Trigger (Runs every 1 minute: keeps DO active 24/7, catches up tasks & Sunday 00:00 UTC wipe)
   */
  async scheduled(controller: any, env: any, ctx: any): Promise<void> {
    console.log('[Worker] ⏰ 1-Minute Cron Trigger: Waking Durable Object, checking 24/7 stream & Sunday 00:00 UTC wipe...');
    if (env?.PUMP_LISTENER) {
      const id = env.PUMP_LISTENER.idFromName('singleton-pump-listener');
      const stub = env.PUMP_LISTENER.get(id);
      await stub.fetch(new Request('https://pump.internal/api/cron-sync', { method: 'POST' }));
    } else {
      globalPipeline.checkSundayWipeSchedule();
    }
  }
};
