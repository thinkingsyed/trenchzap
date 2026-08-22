import { serve } from '@hono/node-server';
import { WebSocketServer, WebSocket } from 'ws';
import { app } from './index';
import { globalPipeline } from './pipeline';
import { getSession, extractSessionTokenFromRawRequest } from './auth';

const PORT = Number(process.env.PORT) || 3000;

// Start pipeline for local dev server
globalPipeline.start();

const server = serve({
  fetch: app.fetch,
  port: PORT
}, (info) => {
  console.log(`\n======================================================`);
  console.log(`⚡ TRENCHZAP Backend Engine Active on http://localhost:${info.port}`);
  console.log(`⚡ Real-time SSE Stream: http://localhost:${info.port}/api/stream`);
  console.log(`⚡ REST API Tokens:      http://localhost:${info.port}/api/tokens`);
  console.log(`⚡ Trench Pipeline:     5s -> Metadata/Narrative | 55s -> Holder Clusters`);
  console.log(`======================================================\n`);
});

// Attach WebSocket Server on same HTTP server
const wss = new WebSocketServer({ server: server as any, path: '/api/ws' });

interface AuthenticatedWebSocket extends WebSocket {
  isAlive?: boolean;
  wallet?: string;
}

wss.on('connection', (ws: AuthenticatedWebSocket, req) => {
  // 1. Authenticate WebSocket Connection
  const token = extractSessionTokenFromRawRequest(req.url, req.headers.cookie);
  const session = getSession(token);

  if (!session) {
    console.warn(`[WS] 🚫 Unauthorized WebSocket connection attempt from ${req.socket.remoteAddress}. Terminating.`);
    ws.send(JSON.stringify({
      type: 'ERROR',
      data: { message: 'Unauthorized: Solana wallet sign-in required.', code: 'AUTH_REQUIRED' },
      timestamp: Date.now()
    }));
    ws.close(4401, 'Unauthorized');
    return;
  }

  ws.wallet = session.wallet;
  ws.isAlive = true;
  console.log(`[WS] 🔌 Client connected & authenticated with wallet ${session.wallet.slice(0, 6)}...${session.wallet.slice(-4)}`);

  ws.on('pong', () => {
    ws.isAlive = true;
  });

  const sendMsg = (msg: any) => {
    if (ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
      } catch (err) {
        console.warn('[WS] Error sending message to client:', err);
      }
    }
  };

  globalPipeline.subscribe(sendMsg);

  ws.on('error', (err) => {
    console.warn('[WS] Socket error:', err.message);
  });

  ws.on('close', () => {
    globalPipeline.unsubscribe(sendMsg);
    console.log(`[WS] 🔌 Client disconnected (${ws.wallet ? ws.wallet.slice(0, 6) + '...' : 'unknown'})`);
  });
});

// Heartbeat ping interval to clean dead connections every 30s
const pingInterval = setInterval(() => {
  wss.clients.forEach((ws: AuthenticatedWebSocket) => {
    if (ws.isAlive === false) {
      return ws.terminate();
    }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => {
  clearInterval(pingInterval);
});
