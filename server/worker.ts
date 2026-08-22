import { TokenRecord, MigrationEvent, SocketMessage, CoinNarrative } from './types';
import { analyzeClusters } from './clustering';
import { fetchTransactionsBatch } from './solana-rpc';

export interface Env {
  PUMP_LISTENER?: any;
  ENVIRONMENT?: string;
  PUMPPORTAL_WS_URL?: string;
  PUMPFUN_API_BASE?: string;
  PUMPFUN_ADVANCED_API?: string;
  ASSETS?: any;
}

const DEFAULT_PUMPPORTAL_WS_URL = 'wss://pumpportal.fun/api/data';
const DEFAULT_PUMPFUN_API_BASE = 'https://frontend-api-v3.pump.fun';
const DEFAULT_PUMPFUN_ADVANCED_API = 'https://advanced-api-v2.pump.fun';

/**
 * Cloudflare Durable Object for 24/7 WebSocket, Phased Alarm Pipeline & Persistent SQLite Storage
 * (Runs on Cloudflare Workers Free Tier)
 */
export class PumpListenerDO {
  private state: any;
  private env: Env;
  private ws: any = null;
  private reconnectTimeout: any = null;
  private pingInterval: any = null;
  private watchdogInterval: any = null;
  private taskProcessorInterval: any = null;
  private lastMessageReceivedAt = 0;
  private tokens: Map<string, TokenRecord> = new Map();
  private wsSubscribers: Set<any> = new Set();
  private sseSubscribers: Set<(msg: SocketMessage) => void> = new Set();
  private isWsConnected = false;
  private isInitialized = false;

  constructor(state: any, env: Env) {
    this.state = state;
    this.env = env;
    this.initDatabase();
    this.init();
  }

  /**
   * Initialize persistent SQLite database schema in Durable Object
   */
  private initDatabase() {
    try {
      if (this.state?.storage?.sql) {
        this.state.storage.sql.exec(`
          CREATE TABLE IF NOT EXISTS tokens (
            mint TEXT PRIMARY KEY,
            json TEXT NOT NULL,
            migrated_at INTEGER NOT NULL,
            created_at INTEGER NOT NULL
          );
          CREATE INDEX IF NOT EXISTS idx_tokens_migrated_at ON tokens (migrated_at DESC);
        `);
      }
    } catch (err) {
      console.warn('[PumpListenerDO] SQLite schema notice:', err);
    }
  }

  private async init() {
    if (this.isInitialized) return;
    this.isInitialized = true;
    await this.loadTokensFromDb();
    this.connectPumpPortal();

    // Schedule a heartbeat alarm every 60 seconds to prevent eviction
    try {
      if (this.state?.storage?.setAlarm) {
        await this.state.storage.setAlarm(Date.now() + 60000);
      }
    } catch (err) {
      console.warn('[PumpListenerDO] Error setting initial alarm:', err);
    }
  }

  /**
   * Durable Object Alarm Handler (Wakes up DO to keep 24/7 connection alive)
   */
  async alarm() {
    try {
      if (!this.isWsConnected || !this.ws) {
        console.log("[PumpListenerDO] ⏰ Alarm fired, WS disconnected — reconnecting");
        this.connectPumpPortal();
      } else {
        // Process pending tasks in case setInterval was suspended
        await this.processPendingTasks();
      }
      // Check Sunday 00:00 UTC database wipe
      await this.checkSundayWipeSchedule();

      // Re-arm the alarm for next 60 seconds
      if (this.state?.storage?.setAlarm) {
        await this.state.storage.setAlarm(Date.now() + 60000);
      }
    } catch (err) {
      console.warn('[PumpListenerDO] Error in alarm handler:', err);
    }
  }


  /**
   * Load Today's tokens (since 00:00 UTC) directly from persistent Database on startup/boot
   */
  public async loadTokensFromDb() {
    try {
      const now = new Date();
      const today00Utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0);

      // 1. Try SQLite storage if available
      if (this.state?.storage?.sql) {
        const cursor = this.state.storage.sql.exec(`
          SELECT json FROM tokens WHERE migrated_at >= ? ORDER BY migrated_at DESC
        `, today00Utc);
        const KNOWN_POOLS = new Set([
          '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
          '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
          'Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1',
          'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX'
        ]);

        for (const row of cursor) {
          if (row?.json) {
            try {
              const token = JSON.parse(row.json) as TokenRecord;
              if (token && token.mint) {
                if (token.topHolders && token.topHolders.length > 0) {
                  const nonPool = token.topHolders.filter(
                    h => !h.isPool && !KNOWN_POOLS.has(h.address) && h.address !== token.pool_address
                  );
                  if (token.clusterMetrics) {
                    token.clusterMetrics.top10Percentage = Number(
                      nonPool.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0).toFixed(2)
                    );
                  }
                }
                this.tokens.set(token.mint, token);
              }
            } catch (e) {}
          }
        }
        console.log(`[PumpListenerDO] 🗄️ Loaded ${this.tokens.size} tokens for Today (since 00:00 UTC) from persistent SQLite database.`);
        return;
      }

      // 2. Fallback to DO KV storage if sql not available
      if (this.state?.storage?.list) {
        const list = await this.state.storage.list({ prefix: 'token:' });
        const KNOWN_POOLS = new Set([
          '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1',
          '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P',
          'Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1',
          'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX'
        ]);
        for (const [, value] of list) {
          if (value) {
            const token = (typeof value === 'string' ? JSON.parse(value) : value) as TokenRecord;
            if (token && token.mint && (token.migrated_timestamp || 0) >= today00Utc) {
              if (token.topHolders && token.topHolders.length > 0) {
                const nonPool = token.topHolders.filter(
                  h => !h.isPool && !KNOWN_POOLS.has(h.address) && h.address !== token.pool_address
                );
                if (token.clusterMetrics) {
                  token.clusterMetrics.top10Percentage = Number(
                    nonPool.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0).toFixed(2)
                  );
                }
              }
              this.tokens.set(token.mint, token);
            }
          }
        }
        console.log(`[PumpListenerDO] 🗄️ Loaded ${this.tokens.size} tokens for Today (since 00:00 UTC) from persistent KV storage.`);
      }
    } catch (err) {
      console.warn('[PumpListenerDO] Error loading tokens from database:', err);
    }
  }

  /**
   * Save / persist a token record to the persistent Database
   */
  public async saveTokenToDb(token: TokenRecord) {
    this.tokens.set(token.mint, token);
    try {
      // 1. Save to SQLite
      if (this.state?.storage?.sql) {
        this.state.storage.sql.exec(
          `INSERT OR REPLACE INTO tokens (mint, json, migrated_at, created_at) VALUES (?, ?, ?, ?)`,
          token.mint,
          JSON.stringify(token),
          token.migrated_timestamp || Date.now(),
          token.migration_detected_at || Date.now()
        );
        return;
      }

      // 2. Save to KV storage
      if (this.state?.storage?.put) {
        await this.state.storage.put(`token:${token.mint}`, token);
      }
    } catch (err) {
      console.warn(`[PumpListenerDO] Error saving token ${token.mint} to DB:`, err);
    }
  }

  /**
   * Check if current time crossed Sunday 00:00 UTC and wipe database
   */
  public async checkSundayWipeSchedule() {
    try {
      const now = Date.now();
      const d = new Date(now);
      const day = d.getUTCDay();
      const currentSunday00Utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day, 0, 0, 0, 0)).getTime();

      let lastWiped: number | null = null;
      if (this.state?.storage?.get) {
        lastWiped = (await this.state.storage.get('last_sunday_wiped_at')) ?? null;
      }

      if (lastWiped === null || lastWiped === 0) {
        // Initial startup / uninitialized baseline: record current week's Sunday without wiping
        console.log(`[PumpListenerDO] ⏰ Initializing Sunday wipe baseline: ${new Date(currentSunday00Utc).toISOString()}`);
        if (this.state?.storage?.put) {
          await this.state.storage.put('last_sunday_wiped_at', currentSunday00Utc);
        }
      } else if (currentSunday00Utc > lastWiped) {
        console.log(`[PumpListenerDO] ⏰ New Sunday 00:00 UTC reached! Wiping database clean...`);
        await this.wipeTokensDb();
        if (this.state?.storage?.put) {
          await this.state.storage.put('last_sunday_wiped_at', currentSunday00Utc);
        }
      }
    } catch (err) {
      console.warn('[PumpListenerDO] Error checking Sunday wipe schedule:', err);
    }
  }

  /**
   * Wipe tokens from database (Sunday 00:00 UTC wipe schedule)
   */
  public async wipeTokensDb() {
    this.tokens.clear();
    try {
      if (this.state?.storage?.sql) {
        this.state.storage.sql.exec(`DELETE FROM tokens`);
      }
      if (this.state?.storage?.list && this.state?.storage?.delete) {
        const list = await this.state.storage.list({ prefix: 'token:' });
        for (const [key] of list) {
          await this.state.storage.delete(key);
        }
      }
      console.log('[PumpListenerDO] 🧹 Database wiped clean successfully.');
    } catch (err) {
      console.warn('[PumpListenerDO] Error wiping database:', err);
    }
    this.broadcast({
      type: 'INIT_STATE',
      data: { tokens: [], isLiveConnected: this.isWsConnected },
      timestamp: Date.now()
    });
  }

  /**
   * Connect to PumpPortal WebSocket for real migration events with active keep-alive
   */
  private connectPumpPortal() {
    const wsUrl = this.env?.PUMPPORTAL_WS_URL || DEFAULT_PUMPPORTAL_WS_URL;
    this.cleanupSockets();

    try {
      console.log(`[PumpListenerDO] 🔌 Connecting to PumpPortal WS: ${wsUrl}`);
      const WS = (globalThis as any).WebSocket;
      if (!WS) {
        console.warn('[PumpListenerDO] WebSocket is not available in global scope.');
        return;
      }

      this.ws = new WS(wsUrl);
      this.lastMessageReceivedAt = Date.now();

      this.ws.addEventListener('open', () => {
        this.isWsConnected = true;
        this.lastMessageReceivedAt = Date.now();
        console.log('[PumpListenerDO] ✅ Connected to PumpPortal WebSocket. Subscribing to migration stream...');
        try {
          this.ws?.send(JSON.stringify({ method: 'subscribeMigration' }));
        } catch (e) {
          console.warn('[PumpListenerDO] Error sending subscribeMigration:', e);
        }

        // Start active heartbeat & keep-alive
        this.startHeartbeat();
      });

      this.ws.addEventListener('message', (event: any) => {
        this.lastMessageReceivedAt = Date.now();
        try {
          const rawStr = typeof event.data === 'string' ? event.data : (event.data?.toString?.() || '');
          if (!rawStr) return;

          const payload = JSON.parse(rawStr);
          if (payload.message && !payload.mint) {
            console.log(`[PumpListenerDO] PumpPortal info: ${payload.message}`);
            return;
          }

          const mint = payload.mint || payload.tokenAddress;
          if (mint && typeof mint === 'string' && mint.length >= 32) {
            const migrationEvent: MigrationEvent = {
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
            this.handleNewMigration(migrationEvent);
          }
        } catch (err) {
          console.error('[PumpListenerDO] Error parsing WS message:', err);
        }
      });

      this.ws.addEventListener('error', (err: any) => {
        console.warn('[PumpListenerDO] WS error:', err?.message || err);
      });

      this.ws.addEventListener('close', () => {
        this.handleDisconnect('Socket closed');
      });
    } catch (err) {
      console.warn('[PumpListenerDO] Failed to open WebSocket:', err);
      this.handleDisconnect('Exception during connect');
    }
  }

  private startHeartbeat() {
    clearInterval(this.pingInterval);
    clearInterval(this.watchdogInterval);

    // 1. Send periodic ping message every 15s
    this.pingInterval = setInterval(() => {
      if (this.ws && this.isWsConnected) {
        try {
          if (typeof this.ws.ping === 'function') {
            this.ws.ping();
          } else if (this.ws.readyState === 1) {
            this.ws.send(JSON.stringify({ method: 'ping' }));
          }
        } catch (e) {}
      }
    }, 15000);

    // 2. Watchdog: force reconnect if silent for > 35s
    this.watchdogInterval = setInterval(() => {
      if (this.isWsConnected && Date.now() - this.lastMessageReceivedAt > 35000) {
        console.warn('[PumpListenerDO] ⚠️ Watchdog: No data received in 35s. Forcing reconnect...');
        this.handleDisconnect('Watchdog timeout');
      }
    }, 10000);

    // 3. Task Processor: Catch up on missed setTimeouts if DO sleeps
    this.taskProcessorInterval = setInterval(() => {
      this.processPendingTasks();
    }, 5000);
  }

  private async processPendingTasks() {
    const now = Date.now();
    for (const [mint, token] of this.tokens.entries()) {
      // Catch up 60s enrichment
      if (token.pipeline_step === 0 && now >= (token.phase1_due_at || 0) && token.stage !== 'fetching_data') {
        this.execute60sEnrichment(mint);
      }
    }
  }

  private cleanupSockets() {
    clearInterval(this.pingInterval);
    clearInterval(this.watchdogInterval);
    clearInterval(this.taskProcessorInterval);
    clearTimeout(this.reconnectTimeout);
    if (this.ws) {
      try {
        if (typeof this.ws.terminate === 'function') this.ws.terminate();
        else if (typeof this.ws.close === 'function') this.ws.close();
      } catch (e) {}
      this.ws = null;
    }
  }

  private handleDisconnect(reason: string) {
    this.isWsConnected = false;
    this.cleanupSockets();
    console.log(`[PumpListenerDO] 🔌 Disconnected (${reason}). Reconnecting in 2s...`);
    this.reconnectTimeout = setTimeout(() => {
      this.connectPumpPortal();
    }, 2000);
  }

  /**
   * Handle Stage 0: Migration Ingested (t = 0s)
   */
  public handleNewMigration(event: MigrationEvent): TokenRecord | null {
    if (event.mint === 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v') {
      return null;
    }
    const now = Date.now();
    const createdTs = event.created_timestamp || now;
    const migratedTs = event.migrated_timestamp || now;
    const bondTimeMs = Math.max(1000, migratedTs - createdTs);

    const record: TokenRecord = {
      mint: event.mint,
      name: event.name || 'Migrated Token',
      symbol: event.symbol || 'PUMP',
      created_timestamp: createdTs,
      migrated_timestamp: migratedTs,
      bond_time_ms: bondTimeMs,
      market_cap: event.market_cap || 0,
      usd_market_cap: event.usd_market_cap || 0,
      ath_market_cap: event.usd_market_cap || 0,
      image_uri: event.image_uri,
      pool_address: event.pool_address,
      stage: 'migrated',
      pipeline_step: 0,
      migration_detected_at: now,
      phase1_due_at: now + 60000
    };

    this.tokens.set(record.mint, record);
    this.saveTokenToDb(record);
    console.log(`[PumpListenerDO] ⚡ Stage 0: Live migration detected for ${record.symbol} (${record.mint.slice(0, 8)}...). Scheduling 60s enrichment timer.`);

    this.broadcast({
      type: 'NEW_MIGRATION',
      data: record,
      timestamp: now
    });

    // Schedule Stage 1 (t = +60s)
    setTimeout(() => {
      this.execute60sEnrichment(record.mint);
    }, 60000);

    return record;
  }

  /**
   * Stage 1: Fetch Real Metadata, AI Narrative, Top Holders & Analyze Clusters after 60s (t = +60s)
   */
  private async execute60sEnrichment(mint: string) {
    const token = this.tokens.get(mint);
    if (!token) return;

    token.stage = 'fetching_data';
    const meta = await this.fetchMetadata(mint);
    if (meta) {
      // Drop Mayhem token in any state
      if (meta.mayhem_state || meta.mayhem || meta.is_mayhem) {
        console.log(`[PumpListenerDO] 🚫 Mayhem token detected for ${token.symbol} (${mint}). Discarding token.`);
        this.tokens.delete(mint);
        try {
          if (this.state?.storage?.sql) {
            this.state.storage.sql.exec(`DELETE FROM tokens WHERE mint = ?`, mint);
          }
          if (this.state?.storage?.delete) {
            await this.state.storage.delete(`token:${mint}`);
          }
        } catch (e) {}
        return;
      }

      token.name = meta.name || token.name;
      token.symbol = meta.symbol || token.symbol;
      token.description = meta.description || token.description;
      token.image_uri = meta.image_uri || token.image_uri;
      token.metadata_uri = meta.metadata_uri || token.metadata_uri;
      token.twitter = meta.twitter || token.twitter;
      token.telegram = meta.telegram || token.telegram;
      token.instagram = meta.instagram || token.instagram;
      token.tiktok = meta.tiktok || token.tiktok;
      token.youtube = meta.youtube || token.youtube;
      token.website = meta.website || token.website;
      token.creator = meta.creator || token.creator;
      token.verified = meta.verified ?? token.verified ?? false;
      token.is_cashback_enabled = meta.is_cashback_enabled ?? token.is_cashback_enabled ?? false;
      if (meta.usd_market_cap) token.usd_market_cap = meta.usd_market_cap;
      if (meta.ath_market_cap) token.ath_market_cap = meta.ath_market_cap;
      if (meta.pump_swap_pool) token.pool_address = meta.pump_swap_pool;
      if (meta.created_timestamp) {
        token.created_timestamp = meta.created_timestamp;
        token.bond_time_ms = Math.max(1000, token.migrated_timestamp - meta.created_timestamp);
      }
    }

    const narrative = await this.fetchNarrative(mint);
    token.narrative = narrative || null;

    const holdersResponse = await this.fetchTopHolders(mint);
    let rawHolders: any[] = [];
    let totalHoldersCount = 0;

    if (Array.isArray(holdersResponse)) {
      rawHolders = holdersResponse;
      totalHoldersCount = holdersResponse.length;
    } else if (holdersResponse && typeof holdersResponse === 'object') {
      if (Array.isArray(holdersResponse.topHolders)) {
        rawHolders = holdersResponse.topHolders;
        totalHoldersCount = holdersResponse.totalHolders || rawHolders.length;
      } else if (Array.isArray(holdersResponse.holders)) {
        rawHolders = holdersResponse.holders;
        totalHoldersCount = holdersResponse.totalHolders || rawHolders.length;
      } else if (Array.isArray(holdersResponse.data)) {
        rawHolders = holdersResponse.data;
        totalHoldersCount = holdersResponse.totalHolders || holdersResponse.total || rawHolders.length;
      }
    }

    const top50 = rawHolders.slice(0, 50);
    const topWallets = top50.map(h => h.address).filter(Boolean);
    const tradesMap = await this.fetchBatchTrades(mint, topWallets);

    const txSignatures: string[] = [];
    for (const h of top50) {
      const trades = tradesMap[h.address] || [];
      const buys = trades.filter((t: any) => t.type === 'buy');
      if (buys.length > 0 && buys[0].tx) {
        txSignatures.push(buys[0].tx);
      } else if (h.fundingSource?.signature) {
        txSignatures.push(h.fundingSource.signature);
      }
    }

    const parsedTxMap = await fetchTransactionsBatch(txSignatures);
    const poolAddresses = [
      token.pool_address,
      meta?.pump_swap_pool,
      meta?.raydium_pool,
      meta?.bonding_curve,
      meta?.associated_bonding_curve
    ].filter(Boolean) as string[];

    const clusterResult = analyzeClusters(rawHolders, 1000000000, tradesMap, parsedTxMap, poolAddresses);
    const traderWallets = clusterResult.normalizedHolders.filter(h => !h.isPool);
    const insiderHolders = traderWallets.filter(h => h.isInsider);
    const insiderTokensTotal = insiderHolders.reduce((sum, h) => sum + h.amount, 0);

    token.totalHolders = totalHoldersCount;
    token.topHolders = clusterResult.normalizedHolders;
    token.walletClusters = clusterResult.walletClusters;
    token.timeClusters = clusterResult.timeClusters;
    token.feePayerClusters = clusterResult.feePayerClusters;
    token.sameAmountClusters = clusterResult.sameAmountClusters;
    token.clusterMetrics = clusterResult.metrics;
    token.insiderAuditSummary = {
      top50Analyzed: traderWallets.length,
      legitBuyersCount: traderWallets.length - insiderHolders.length,
      flaggedInsidersCount: insiderHolders.length,
      insiderSupplyPercentage: Number((insiderTokensTotal / 1000000000 * 100).toFixed(2)),
      insiderTokensTotal
    };
    token.stage = 'complete';
    token.pipeline_step = 1;

    this.saveTokenToDb(token);
    console.log(`[PumpListenerDO] ⚡ Stage 1 COMPLETE for ${token.symbol}: ${clusterResult.walletClusters.length} wallet clusters, ${clusterResult.feePayerClusters.length} fee-payer clusters, ${insiderHolders.length} flagged 0-buy insiders.`);
    this.broadcast({
      type: 'HOLDERS_UPDATE',
      data: token,
      timestamp: Date.now()
    });
  }

  /**
   * Helper API callers for real token enrichment
   */
  private async fetchBatchTrades(mint: string, wallets: string[]): Promise<Record<string, any[]>> {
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
            const res = await fetch(`https://swap-api.pump.fun/v1/coins/${mint}/trades/batch`, {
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
            console.warn(`[PumpListenerDO] batch trades chunk error for ${mint}:`, e);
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
      console.warn(`[PumpListenerDO] fetchBatchTrades error for ${mint}:`, err);
    }
    return results;
  }

  private async fetchMetadata(mint: string): Promise<any> {
    try {
      const apiBase = this.env?.PUMPFUN_API_BASE || DEFAULT_PUMPFUN_API_BASE;
      const headers = {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36'
      };
      // Try coins-v3 first
      const res = await fetch(`${apiBase}/coins-v3/${mint}`, { headers });
      if (res.ok) return await res.json();

      // Fallback to coins v1/v2
      const fallbackRes = await fetch(`${apiBase}/coins/${mint}`, { headers });
      if (fallbackRes.ok) return await fallbackRes.json();
    } catch (err) {
      console.warn(`[PumpListenerDO] fetchMetadata error for ${mint}:`, err);
    }
    return null;
  }

  private async fetchNarrative(mint: string): Promise<CoinNarrative | null> {
    try {
      const apiBase = this.env?.PUMPFUN_API_BASE || DEFAULT_PUMPFUN_API_BASE;
      const res = await fetch(`${apiBase}/coin-narrative/by-mints`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'TrenchZap/1.0' },
        body: JSON.stringify({ mints: [mint], locale: "en" })
      });
      if (res.ok) {
        const data = (await res.json()) as any;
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
              status: item.status || 'active',
              narrativeGeneratedAt: item.updated_at ? new Date(item.updated_at).getTime() : (item.narrativeGeneratedAt || Date.now())
            };
          }
        }
      }
    } catch (err) {
      console.warn(`[PumpListenerDO] fetchNarrative error for ${mint}:`, err);
    }
    return null;
  }

  private async fetchTopHolders(mint: string): Promise<any> {
    try {
      const advApi = this.env?.PUMPFUN_ADVANCED_API || DEFAULT_PUMPFUN_ADVANCED_API;
      const res = await fetch(`${advApi}/coins/top-holders/${mint}`, {
        headers: { 'Accept': 'application/json', 'User-Agent': 'TrenchZap/1.0' }
      });
      if (res.ok) return await res.json();
    } catch (err) {
      console.warn(`[PumpListenerDO] fetchTopHolders error for ${mint}:`, err);
    }
    return null;
  }

  private broadcast(msg: SocketMessage) {
    const payloadStr = JSON.stringify(msg);

    // Broadcast to WebSocket clients using Hibernation API if available
    if (this.state?.getWebSockets) {
      for (const ws of this.state.getWebSockets()) {
        try {
          ws.send(payloadStr);
        } catch (err) {
          console.warn('[PumpListenerDO] Error sending to WS subscriber:', err);
        }
      }
    } else {
      // Fallback
      for (const ws of this.wsSubscribers) {
        try {
          ws.send(payloadStr);
        } catch (err) {
          console.warn('[PumpListenerDO] Error sending to WS subscriber:', err);
        }
      }
    }

    // Broadcast to SSE clients
    for (const sseListener of this.sseSubscribers) {
      try {
        sseListener(msg);
      } catch (err) {
        console.warn('[PumpListenerDO] Error sending to SSE subscriber:', err);
      }
    }
  }

  public async clearTokens() {
    await this.wipeTokensDb();
  }

  public getStats() {
    const all = Array.from(this.tokens.values());
    const totalMigrated = all.length;
    const clusterAlerts = all.filter(t => t.clusterMetrics && (t.clusterMetrics.riskLevel === 'HIGH' || t.clusterMetrics.riskLevel === 'CRITICAL')).length;
    const avgBondMinutes = all.length > 0
      ? Math.round(all.reduce((acc, t) => acc + (t.bond_time_ms / 60000), 0) / all.length)
      : 0;

    return {
      totalMigrated,
      clusterAlerts,
      avgBondMinutes,
      isLiveWs: this.isWsConnected,
      wipeSchedule: 'Sunday 00:00 UTC',
      timestamp: Date.now()
    };
  }

  public getTokens(): TokenRecord[] {
    return Array.from(this.tokens.values())
      .filter(t => t.mint !== 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' && !t.mayhem_state && !(t as any).mayhem && !(t as any).is_mayhem)
      .sort((a, b) => b.migration_detected_at - a.migration_detected_at);
  }

  public getToken(mint: string): TokenRecord | undefined {
    const memoryToken = this.tokens.get(mint);
    if (memoryToken) return memoryToken;
    if (this.state?.storage?.sql) {
      try {
        const cursor = this.state.storage.sql.exec(`SELECT json FROM tokens WHERE mint = ?`, mint);
        for (const row of cursor) {
          if (row?.json) {
            const parsed = JSON.parse(row.json) as TokenRecord;
            if (parsed && parsed.mint) return parsed;
          }
        }
      } catch {}
    }
    return undefined;
  }

  /**
   * Query tokens for a specific timestamp range (e.g. historical day) from SQLite
   */
  public queryTokensByRange(startMs: number, endMs: number): TokenRecord[] {
    if (this.state?.storage?.sql) {
      const results: TokenRecord[] = [];
      try {
        const cursor = this.state.storage.sql.exec(`
          SELECT json FROM tokens WHERE migrated_at >= ? AND migrated_at < ? ORDER BY migrated_at DESC
        `, startMs, endMs);
        for (const row of cursor) {
          if (row?.json) {
            try {
              const token = JSON.parse(row.json) as TokenRecord;
              if (token && token.mint && !token.mayhem_state && !(token as any).mayhem && !(token as any).is_mayhem) {
                results.push(token);
              }
            } catch (e) {}
          }
        }
        return results;
      } catch (err) {
        console.warn('[PumpListenerDO] Error querying tokens by range from SQLite:', err);
      }
    }

    // Fallback: filter active in-memory tokens by range
    return this.getTokens().filter(t => {
      const ts = t.migrated_timestamp || t.migration_detected_at || 0;
      return ts >= startMs && ts < endMs;
    });
  }

  /**
   * Refresh ATH Market Caps for tokens (either active tokens or a specified historical subset)
   */
  public async refreshAthMarketCaps(tokensToRefresh?: TokenRecord[]): Promise<TokenRecord[]> {
    const list = tokensToRefresh && tokensToRefresh.length > 0 ? tokensToRefresh : Array.from(this.tokens.values());
    const targetList = list.slice(0, 25);
    console.log(`[PumpListenerDO] 📈 Refreshing ATH for ${targetList.length} tokens in batches of 5...`);

    const chunkSize = 5;
    for (let i = 0; i < targetList.length; i += chunkSize) {
      const chunk = targetList.slice(i, i + chunkSize);
      await Promise.allSettled(
        chunk.map(async (token) => {
          try {
            const meta = await this.fetchMetadata(token.mint);
            if (meta) {
              if (meta.mayhem_state || meta.mayhem || meta.is_mayhem) {
                this.tokens.delete(token.mint);
                if (this.state?.storage?.sql) {
                  this.state.storage.sql.exec(`DELETE FROM tokens WHERE mint = ?`, token.mint);
                }
                return;
              }
              if (meta.ath_market_cap) token.ath_market_cap = Number(meta.ath_market_cap);
              if (meta.usd_market_cap) token.usd_market_cap = Number(meta.usd_market_cap);
              if (meta.name) token.name = meta.name;
              if (meta.symbol) token.symbol = meta.symbol;
              await this.saveTokenToDb(token);
            }
          } catch (err) {
            console.warn(`[PumpListenerDO] Failed to refresh ATH for ${token.mint}:`, err);
          }
        })
      );
    }

    return targetList
      .filter(t => t.mint !== 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' && !t.mayhem_state && !(t as any).mayhem && !(t as any).is_mayhem)
      .sort((a, b) => (b.migrated_timestamp || b.migration_detected_at || 0) - (a.migrated_timestamp || a.migration_detected_at || 0));
  }

  /**
   * DO Fetch Request Router
   */
  async fetch(request: Request): Promise<Response> {
    if (this.tokens.size === 0) {
      await this.loadTokensFromDb();
    }
    const url = new URL(request.url);

    // WebSocket Stream
    if (url.pathname === '/api/ws' || (url.pathname === '/api/stream' && request.headers.get('Upgrade') === 'websocket')) {
      const webSocketPair = new (globalThis as any).WebSocketPair();
      const [client, server] = Object.values(webSocketPair) as [any, any];

      if (this.state?.acceptWebSocket) {
        this.state.acceptWebSocket(server);
      } else {
        this.wsSubscribers.add(server);
        server.accept();
        server.addEventListener('close', () => {
          this.wsSubscribers.delete(server);
        });
      }

      server.send(JSON.stringify({
        type: 'INIT_STATE',
        data: {
          tokens: this.getTokens(),
          isLiveConnected: this.isWsConnected
        },
        timestamp: Date.now()
      }));

      return new Response(null, { status: 101, webSocket: client } as any);
    }

    // Server-Sent Events (SSE) Stream
    if (url.pathname === '/api/stream') {
      const { readable, writable } = new TransformStream();
      const writer = writable.getWriter();
      const encoder = new TextEncoder();

      const sendEvent = (msg: SocketMessage) => {
        try {
          const payload = `data: ${JSON.stringify(msg)}\n\n`;
          writer.write(encoder.encode(payload));
        } catch (err) {
          console.warn('[PumpListenerDO] SSE write error:', err);
        }
      };

      // Send initial snapshot from persistent database
      sendEvent({
        type: 'INIT_STATE',
        data: {
          tokens: this.getTokens(),
          isLiveConnected: this.isWsConnected
        },
        timestamp: Date.now()
      });

      this.sseSubscribers.add(sendEvent);

      // Keep-alive ping
      const pingInterval = setInterval(() => {
        try {
          writer.write(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(pingInterval);
        }
      }, 15000);

      request.signal.addEventListener('abort', () => {
        clearInterval(pingInterval);
        this.sseSubscribers.delete(sendEvent);
        writer.close().catch(() => {});
      });

      return new Response(readable, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    // REST: Refresh ATH Market Caps (optionally for a specific date range)
    // REST: Refresh ATH Market Caps (supports chunked mints to prevent Cloudflare 50-subrequest limits)
    if (url.pathname === '/api/tokens/refresh-ath') {
      let requestedMints: string[] | undefined;
      let targetTokens: TokenRecord[] | undefined;

      if (request.method === 'POST') {
        try {
          const body = (await request.clone().json()) as any;
          if (Array.isArray(body?.mints)) {
            requestedMints = body.mints.filter((m: any) => typeof m === 'string' && m.length >= 32);
          }
        } catch {}
      }

      if (!requestedMints) {
        const mintsParam = url.searchParams.get('mints');
        if (mintsParam) {
          requestedMints = mintsParam.split(',').filter((m) => m.length >= 32);
        }
      }

      if (requestedMints && requestedMints.length > 0) {
        // Refresh specific requested mints (capped at 25 per request to strictly respect Cloudflare's subrequest limit)
        const cappedMints = requestedMints.slice(0, 25);
        targetTokens = [];
        for (const m of cappedMints) {
          const t = this.getToken(m);
          if (t) targetTokens.push(t);
        }
      } else {
        const startParam = url.searchParams.get('start');
        const endParam = url.searchParams.get('end');
        if (startParam && endParam) {
          const startMs = Number(startParam);
          const endMs = Number(endParam);
          if (!isNaN(startMs) && !isNaN(endMs)) {
            targetTokens = this.queryTokensByRange(startMs, endMs).slice(0, 25);
          }
        } else {
          // Default to refreshing top 25 tokens
          targetTokens = this.getTokens().slice(0, 25);
        }
      }

      const refreshed = await this.refreshAthMarketCaps(targetTokens);
      return new Response(JSON.stringify({
        success: true,
        count: refreshed.length,
        tokens: refreshed
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // REST: Get Tokens from Database (all today's tokens or specific historical date range)
    if (url.pathname === '/api/tokens' && request.method === 'GET') {
      const startParam = url.searchParams.get('start');
      const endParam = url.searchParams.get('end');

      if (startParam && endParam) {
        const startMs = Number(startParam);
        const endMs = Number(endParam);
        if (!isNaN(startMs) && !isNaN(endMs)) {
          const tokens = this.queryTokensByRange(startMs, endMs);
          return new Response(JSON.stringify({
            success: true,
            count: tokens.length,
            tokens
          }), {
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
          });
        }
      }

      const sorted = this.getTokens();
      return new Response(JSON.stringify({
        success: true,
        count: sorted.length,
        tokens: sorted
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // REST: Get Single Token by Mint
    if (url.pathname.startsWith('/api/tokens/')) {
      const mint = url.pathname.replace('/api/tokens/', '');
      const token = this.tokens.get(mint);
      if (!token || token.mayhem_state || (token as any).mayhem || (token as any).is_mayhem) {
        return new Response(JSON.stringify({ success: false, error: 'Token not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
        });
      }
      return new Response(JSON.stringify({ success: true, token }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }


    // REST: Stats
    if (url.pathname === '/api/stats') {
      return new Response(JSON.stringify({
        success: true,
        stats: this.getStats()
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // REST: Reset Database
    if (url.pathname === '/api/reset' && request.method === 'POST') {
      await this.wipeTokensDb();
      return new Response(JSON.stringify({ success: true, message: 'Database wiped clean' }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    // REST: 1-Minute Cron Trigger Migration Sync (Heartbeat for 24/7 liveness & Sunday 00:00 UTC wipe)
    if ((url.pathname === '/api/cron-sync' || url.pathname === '/api/sync') && (request.method === 'POST' || request.method === 'GET')) {
      // 1. Check socket liveness - reconnect if disconnected
      if (!this.isWsConnected || !this.ws) {
        console.log('[PumpListenerDO] ⏰ Cron sync: WS disconnected — reconnecting to PumpPortal...');
        this.connectPumpPortal();
      }

      // 2. Catch up any overdue 60s tasks
      await this.processPendingTasks();

      // 3. Check Sunday 00:00 UTC database wipe
      await this.checkSundayWipeSchedule();

      // 4. Ensure DO alarm is scheduled
      try {
        if (this.state?.storage?.setAlarm) {
          const currentAlarm = await this.state.storage.getAlarm?.();
          if (!currentAlarm || currentAlarm <= Date.now()) {
            await this.state.storage.setAlarm(Date.now() + 60000);
          }
        }
      } catch (e) {}

      return new Response(JSON.stringify({
        success: true,
        isLiveConnected: this.isWsConnected,
        tokensCount: this.getTokens().length,
        wipeSchedule: 'Sunday 00:00 UTC',
        timestamp: Date.now()
      }), {
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
      });
    }

    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  /**
   * Hibernation API WebSocket Event Handlers
   */
  async webSocketMessage(ws: any, message: string | ArrayBuffer) {
    // Optionally handle incoming messages from subscribers
  }

  async webSocketClose(ws: any, code: number, reason: string, wasClean: boolean) {
    // Optionally handle cleanup, though Hibernation API automatically removes the WS from getWebSockets()
  }

  async webSocketError(ws: any, error: any) {
    console.warn('[PumpListenerDO] Inbound WS error:', error);
  }
}
