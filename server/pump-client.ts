import NodeWebSocket from 'ws';
import { MigrationEvent, CoinNarrative } from './types';

const PUMPFUN_API_BASE = process.env?.PUMPFUN_API_BASE || 'https://frontend-api-v3.pump.fun';
const PUMPFUN_ADVANCED_API = process.env?.PUMPFUN_ADVANCED_API || 'https://advanced-api-v2.pump.fun';
const PUMPPORTAL_WS_URL = process.env?.PUMPPORTAL_WS_URL || 'wss://pumpportal.fun/api/data';

const PUMPFUN_SWAP_API = process.env?.PUMPFUN_SWAP_API || 'https://swap-api.pump.fun';

const getWebSocketClass = (): any => {
  if (typeof (globalThis as any).WebSocket !== 'undefined') {
    return (globalThis as any).WebSocket;
  }
  return NodeWebSocket;
};

export class PumpClient {
  private ws: any = null;
  private isConnected = false;
  private reconnectTimeout: any = null;
  private onMigrationCallback: ((event: MigrationEvent) => void) | null = null;

  /**
   * Fetch token metadata from Pump.fun Coins V3
   */
  async fetchMetadata(mint: string): Promise<any> {
    try {
      const headers = {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
      };
      const url = `${PUMPFUN_API_BASE}/coins-v3/${mint}`;
      const res = await fetch(url, { headers });
      if (res.ok) {
        return await res.json();
      }
      // Fallback
      const fallbackRes = await fetch(`${PUMPFUN_API_BASE}/coins/${mint}`, { headers });
      if (fallbackRes.ok) {
        return await fallbackRes.json();
      }
    } catch (err) {
      console.warn(`[PumpClient] coins-v3 fetch error for ${mint}:`, err);
    }
    return null;
  }

  /**
   * Fetch coin narrative from Pump.fun AI narrative API
   */
  async fetchNarrative(mint: string): Promise<CoinNarrative | null> {
    try {
      const url = `${PUMPFUN_API_BASE}/coin-narrative/by-mints`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'TrenchZap/1.0'
        },
        body: JSON.stringify({ mints: [mint], locale: 'en' })
      });
      if (res.ok) {
        const data = await res.json() as any;
        let item: any = null;
        if (Array.isArray(data) && data.length > 0) {
          item = data[0];
        } else if (data && typeof data === 'object') {
          item = data[mint] || data.narratives?.[0] || data.data?.[0] || (data.story || data.narrative ? data : null);
        }
        if (item) {
          const story = typeof item === 'string' ? item : (item.story || item.narrative || '');
          if (story) {
            return {
              story,
              citations: item.citations || [],
              topTweets: item.topTweets || [],
              narrativeGeneratedAt: item.updated_at ? new Date(item.updated_at).getTime() : (item.narrativeGeneratedAt || item.processedAt || Date.now()),
              status: item.status || 'active'
            };
          }
        }
      }
    } catch (err) {
      console.warn(`[PumpClient] narrative fetch error for ${mint}:`, err);
    }
    return null;
  }

  /**
   * Fetch top holders with provenance from Pump.fun Advanced API
   */
  async fetchTopHolders(mint: string): Promise<any> {
    try {
      const url = `${PUMPFUN_ADVANCED_API}/coins/top-holders/${mint}`;
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json', 'User-Agent': 'TrenchZap/1.0' }
      });
      if (res.ok) {
        return await res.json();
      }
    } catch (err) {
      console.warn(`[PumpClient] top-holders fetch error for ${mint}:`, err);
    }
    return null;
  }

  /**
   * Fetch batch trades for an array of wallet addresses.
   * Splits into chunks of max 25 (Pump.fun allows up to 30 addresses per request).
   */
  async fetchBatchTrades(mint: string, wallets: string[]): Promise<Record<string, any[]>> {
    if (!wallets || wallets.length === 0) return {};
    const results: Record<string, any[]> = {};
    const chunkSize = 25;
    const chunks: string[][] = [];
    for (let i = 0; i < wallets.length; i += chunkSize) {
      chunks.push(wallets.slice(i, i + chunkSize));
    }

    try {
      const responses = await Promise.all(
        chunks.map(async (chunk) => {
          try {
            const res = await fetch(`${PUMPFUN_SWAP_API}/v1/coins/${mint}/trades/batch`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'TrenchZap/1.0',
                'Origin': 'https://pump.fun',
                'Referer': 'https://pump.fun/'
              },
              body: JSON.stringify({ userAddresses: chunk })
            });
            if (res.ok) {
              return await res.json();
            }
          } catch (e) {
            console.warn(`[PumpClient] batch trades chunk error for ${mint}:`, e);
          }
          return {};
        })
      );

      for (const resp of responses) {
        if (resp && typeof resp === 'object') {
          Object.assign(results, resp);
        }
      }
    } catch (err) {
      console.warn(`[PumpClient] fetchBatchTrades error for ${mint}:`, err);
    }
    return results;
  }


  private pingInterval: any = null;
  private watchdogInterval: any = null;
  private lastMessageReceivedAt = 0;

  /**
   * Connect to PumpPortal WebSocket with active keep-alive and zombie watchdog
   */
  connectPumpPortal(onMigration: (event: MigrationEvent) => void) {
    this.onMigrationCallback = onMigration;
    this.cleanupSockets();

    try {
      console.log(`[PumpClient] Connecting to PumpPortal WS: ${PUMPPORTAL_WS_URL}`);
      const WS = getWebSocketClass();
      this.ws = new WS(PUMPPORTAL_WS_URL);
      this.lastMessageReceivedAt = Date.now();

      const attachEvent = (event: string, callback: (...args: any[]) => void) => {
        if (typeof this.ws?.on === 'function') {
          this.ws.on(event, callback);
        } else if (typeof this.ws?.addEventListener === 'function') {
          this.ws.addEventListener(event, (e: any) => {
            if (event === 'message') {
              callback(e.data);
            } else {
              callback(e);
            }
          });
        }
      };

      attachEvent('open', () => {
        this.isConnected = true;
        this.lastMessageReceivedAt = Date.now();
        console.log('[PumpClient] ✅ Connected to PumpPortal WebSocket. Subscribing to migration stream...');
        try {
          this.ws?.send(JSON.stringify({ method: 'subscribeMigration' }));
        } catch (e) {
          console.warn('[PumpClient] Send error:', e);
        }

        // Start active ping keep-alive every 15s
        this.startHeartbeat();
      });

      attachEvent('message', (data: any) => {
        this.lastMessageReceivedAt = Date.now();
        try {
          const rawStr = typeof data === 'string' ? data : (data?.toString?.() || '');
          const payload = JSON.parse(rawStr);
          // Ignore subscription confirmation / text-only status messages
          if (payload.message && !payload.mint) {
            console.log(`[PumpClient] PumpPortal: ${payload.message}`);
            return;
          }

          // Extract mint address (must be valid Solana base58 address string)
          const mint = payload.mint || payload.tokenAddress;
          if (mint && typeof mint === 'string' && mint.length >= 32) {
            const event: MigrationEvent = {
              mint,
              name: payload.name || 'Migrated Token',
              symbol: payload.symbol || 'PUMP',
              created_timestamp: payload.created_timestamp ? Number(payload.created_timestamp) : undefined,
              migrated_timestamp: payload.migrated_timestamp ? Number(payload.migrated_timestamp) : Date.now(),
              market_cap: Number(payload.market_cap || payload.solAmount || 0),
              usd_market_cap: Number(payload.usd_market_cap || payload.marketCapUsd || 0),
              image_uri: payload.image_uri || payload.image,
              pool_address: payload.pool_address || payload.raydium_pool || payload.pump_swap_pool
            };
            this.onMigrationCallback?.(event);
          }
        } catch (err) {
          console.error('[PumpClient] Error parsing WS message:', err);
        }
      });

      attachEvent('ping', () => {
        this.lastMessageReceivedAt = Date.now();
        try {
          if (typeof this.ws?.pong === 'function') this.ws.pong();
        } catch (e) {}
      });

      attachEvent('pong', () => {
        this.lastMessageReceivedAt = Date.now();
      });

      attachEvent('error', (err: any) => {
        console.warn('[PumpClient] WS error:', err?.message || err);
      });

      attachEvent('close', () => {
        this.handleDisconnect('Socket closed event');
      });
    } catch (err) {
      console.warn('[PumpClient] Failed to open WebSocket:', err);
      this.handleDisconnect('Exception during connect');
    }
  }

  private startHeartbeat() {
    clearInterval(this.pingInterval);
    clearInterval(this.watchdogInterval);

    // 1. Send Ping Frame every 15s to keep TCP alive
    this.pingInterval = setInterval(() => {
      if (this.ws && this.isConnected) {
        try {
          if (typeof this.ws.ping === 'function') {
            this.ws.ping();
          } else if (this.ws.readyState === 1) {
            // Web standard WS keepalive ping message
            this.ws.send(JSON.stringify({ method: 'ping' }));
          }
        } catch (e) {
          console.warn('[PumpClient] Error sending heartbeat ping:', e);
        }
      }
    }, 15000);

    // 2. Watchdog: If no message/ping/pong for > 35s, socket is zombie - force reconnect
    this.watchdogInterval = setInterval(() => {
      if (this.isConnected && Date.now() - this.lastMessageReceivedAt > 35000) {
        console.warn('[PumpClient] ⚠️ Socket watchdog: No data/pong received in 35s (zombie connection). Force reconnecting...');
        this.handleDisconnect('Watchdog timeout');
      }
    }, 10000);
  }

  private cleanupSockets() {
    clearInterval(this.pingInterval);
    clearInterval(this.watchdogInterval);
    clearTimeout(this.reconnectTimeout);
    if (this.ws) {
      try {
        if (typeof this.ws.terminate === 'function') {
          this.ws.terminate();
        } else if (typeof this.ws.close === 'function') {
          this.ws.close();
        }
      } catch (e) {}
      this.ws = null;
    }
  }

  private handleDisconnect(reason: string) {
    this.isConnected = false;
    this.cleanupSockets();
    console.log(`[PumpClient] 🔌 Disconnected (${reason}). Reconnecting to PumpPortal in 2s...`);
    this.reconnectTimeout = setTimeout(() => {
      if (this.onMigrationCallback) this.connectPumpPortal(this.onMigrationCallback);
    }, 2000);
  }

  isLive(): boolean {
    return this.isConnected;
  }
}
