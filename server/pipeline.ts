import { TokenRecord, MigrationEvent, SocketMessage } from './types';
import { PumpClient } from './pump-client';
import { analyzeClusters } from './clustering';
import { fetchTransactionsBatch } from './solana-rpc';

/**
 * Get the timestamp of Sunday 00:00:00 UTC for the current week of the given timestamp
 */
export function getSunday00UtcForWeek(ts: number = Date.now()): number {
  const d = new Date(ts);
  const day = d.getUTCDay(); // 0 is Sunday, 1 is Monday, ..., 6 is Saturday
  const sunday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day, 0, 0, 0, 0));
  return sunday.getTime();
}

/**
 * Check if the given date matches Sunday 00:00 UTC (exact minute)
 */
export function isSunday00Utc(d: Date = new Date()): boolean {
  return d.getUTCDay() === 0 && d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
}

export class MigrationPipeline {
  private tokens: Map<string, TokenRecord> = new Map();
  private clientListeners: Set<(msg: SocketMessage) => void> = new Set();
  private pumpClient: PumpClient;
  private wipeInterval: any = null;
  private lastWipedSundayUtc: number = 0;
  private isStarted = false;

  constructor(initialTimestamp: number = Date.now()) {
    this.pumpClient = new PumpClient();
    this.lastWipedSundayUtc = getSunday00UtcForWeek(initialTimestamp);
  }

  public start() {
    if (this.isStarted) return;
    this.isStarted = true;
    this.init();
    try {
      // Check Sunday 00:00 UTC database wipe schedule every 30 seconds
      this.wipeInterval = setInterval(() => this.checkSundayWipeSchedule(), 30000);
    } catch (err) {
      console.warn('[Pipeline] Timers skipped in worker isolate:', err);
    }
  }

  /**
   * Check if current time has crossed Sunday 00:00 UTC and wipe the database
   */
  public checkSundayWipeSchedule(simulatedTimestamp?: number): boolean {
    const currentTs = simulatedTimestamp ?? Date.now();
    const currentWeekSundayUtc = getSunday00UtcForWeek(currentTs);

    if (currentWeekSundayUtc > this.lastWipedSundayUtc) {
      console.log(`[Pipeline] ⏰ Sunday 00:00 UTC reached (Week: ${new Date(currentWeekSundayUtc).toISOString()})! Wiping database clean...`);
      this.lastWipedSundayUtc = currentWeekSundayUtc;
      this.clearTokens();
      return true;
    }
    return false;
  }

  /**
   * Completely wipe / clear all stored tokens for a clean database
   */
  public clearTokens() {
    this.tokens.clear();
    console.log('[Pipeline] 🧹 Database wiped clean. 0 tokens in store.');
    this.broadcast({
      type: 'INIT_STATE',
      data: {
        tokens: [],
        isLiveConnected: this.pumpClient.isLive()
      },
      timestamp: Date.now()
    });
  }

  private init() {
    // Connect to live PumpPortal WebSocket for real migration events
    this.pumpClient.connectPumpPortal((event) => {
      this.handleNewMigration(event);
    });
  }

  /**
   * Register client subscriber for real-time messages
   */
  subscribe(listener: (msg: SocketMessage) => void) {
    this.clientListeners.add(listener);
    // Send initial snapshot of tokens
    listener({
      type: 'INIT_STATE',
      data: {
        tokens: this.getTokens(),
        isLiveConnected: this.pumpClient.isLive()
      },
      timestamp: Date.now()
    });
  }

  unsubscribe(listener: (msg: SocketMessage) => void) {
    this.clientListeners.delete(listener);
  }

  private broadcast(msg: SocketMessage) {
    for (const listener of this.clientListeners) {
      try {
        listener(msg);
      } catch (err) {
        console.error('[Pipeline] Error notifying listener:', err);
      }
    }
  }

  /**
   * Handle Stage 0: Real Migration Ingested (t = 0s)
   */
  handleNewMigration(event: MigrationEvent): TokenRecord {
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
      phase1_due_at: now + 60000 // 60-second delay for full metadata & top holders
    };

    this.tokens.set(record.mint, record);

    console.log(`[Pipeline] ⚡ Stage 0: Live migration detected for ${record.symbol} (${record.mint.slice(0, 8)}...). Scheduling 60s enrichment timer.`);
    this.broadcast({
      type: 'NEW_MIGRATION',
      data: record,
      timestamp: now
    });

    // Schedule Phase 1 (60s later: fetch metadata, narrative, top holders & clusters)
    setTimeout(() => {
      this.execute60sEnrichment(record.mint);
    }, 60000);

    return record;
  }

  /**
   * Handle Stage 1: Fetch Real Metadata, AI Narrative, Top Holders & Analyze Clusters after 60 seconds (t = +60s)
   */
  public async execute60sEnrichment(mint: string) {
    const token = this.tokens.get(mint);
    if (!token) return;

    console.log(`[Pipeline] 📜 Stage 1 (t=+60s): Fetching metadata, narrative & top holders for ${token.symbol} (${mint})...`);
    token.stage = 'fetching_data';

    // 1. Query Pump.fun Coins V3
    const meta = await this.pumpClient.fetchMetadata(mint);
    if (meta) {
      // Exclude Mayhem tokens in any state
      if (meta.mayhem_state || meta.mayhem || meta.is_mayhem) {
        console.log(`[Pipeline] 🚫 Mayhem token detected for ${token.symbol} (${mint}) in state: ${JSON.stringify(meta.mayhem_state || meta.mayhem)}. Discarding token.`);
        this.tokens.delete(mint);
        return;
      }

      token.name = meta.name || token.name;
      token.symbol = meta.symbol || token.symbol;
      token.description = meta.description || token.description;
      token.image_uri = meta.image_uri || token.image_uri;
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

    // 2. Query Pump.fun Narrative
    const narrative = await this.pumpClient.fetchNarrative(mint);
    token.narrative = narrative || null;

    // 3. Query Top Holders from Advanced API
    const holdersResponse = await this.pumpClient.fetchTopHolders(mint);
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

    // 4. Batch Fetch Trades for Top 50 Holders to Audit Insiders & Extract Buy Transaction Hashes
    const topWallets = rawHolders.slice(0, 50).map(h => h.address).filter(Boolean);
    const tradesMap = await this.pumpClient.fetchBatchTrades(mint, topWallets);

    // 5. Query Free Solana Mainnet RPC for Transactions (Fee Payer & Gas)
    const txSignatures: string[] = [];
    for (const h of rawHolders.slice(0, 50)) {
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

    console.log(`[Pipeline] ✅ Stage 1 (60s enrichment) COMPLETE for ${token.symbol}: ${clusterResult.walletClusters.length} wallet clusters, ${clusterResult.feePayerClusters.length} fee-payer clusters, ${insiderHolders.length} flagged 0-buy insiders.`);
    this.broadcast({
      type: 'HOLDERS_UPDATE',
      data: token,
      timestamp: Date.now()
    });
  }

  /**
   * Refresh ATH Market Cap for all active tokens by querying token metadata API endpoint
   */
  public async refreshAthMarketCaps(tokensToRefresh?: TokenRecord[]): Promise<TokenRecord[]> {
    const targetList = tokensToRefresh && tokensToRefresh.length > 0 ? tokensToRefresh : Array.from(this.tokens.values());
    console.log(`[Pipeline] 📈 Refreshing ATH Market Caps for ${targetList.length} tokens...`);
    const promises = targetList.map(async (token) => {
      try {
        const meta = await this.pumpClient.fetchMetadata(token.mint);
        if (meta) {
          if (meta.mayhem_state || meta.mayhem || meta.is_mayhem) {
            this.tokens.delete(token.mint);
            return;
          }
          if (meta.ath_market_cap) token.ath_market_cap = meta.ath_market_cap;
          if (meta.usd_market_cap) token.usd_market_cap = meta.usd_market_cap;
        }
      } catch (err) {
        console.warn(`[Pipeline] Failed to refresh ATH for ${token.mint}:`, err);
      }
    });

    await Promise.allSettled(promises);
    return targetList
      .filter(t => t.mint !== 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' && !t.mayhem_state && !(t as any).mayhem && !(t as any).is_mayhem)
      .sort((a, b) => (b.migrated_timestamp || b.migration_detected_at || 0) - (a.migrated_timestamp || a.migration_detected_at || 0));
  }

  getTokens(start?: number, end?: number): TokenRecord[] {
    let tokens = Array.from(this.tokens.values())
      .filter(t => t.mint !== 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' && !t.mayhem_state && !(t as any).mayhem && !(t as any).is_mayhem);

    if (start !== undefined && end !== undefined) {
      tokens = tokens.filter(t => {
        const ts = t.migrated_timestamp || t.migration_detected_at || 0;
        return ts >= start && ts < end;
      });
    }

    return tokens.sort((a, b) => (b.migrated_timestamp || b.migration_detected_at || 0) - (a.migrated_timestamp || a.migration_detected_at || 0));
  }

  getToken(mint: string): TokenRecord | undefined {
    const token = this.tokens.get(mint);
    if (token && (token.mayhem_state || (token as any).mayhem || (token as any).is_mayhem)) {
      return undefined;
    }
    return token;
  }

  getStats() {
    const all = this.getTokens();
    const totalMigrated = all.length;
    const clusterAlerts = all.filter(t => t.clusterMetrics && (t.clusterMetrics.riskLevel === 'HIGH' || t.clusterMetrics.riskLevel === 'CRITICAL')).length;
    const avgBondMinutes = all.length > 0
      ? Math.round(all.reduce((acc, t) => acc + (t.bond_time_ms / 60000), 0) / all.length)
      : 0;

    return {
      totalMigrated,
      clusterAlerts,
      avgBondMinutes,
      isLiveWs: this.pumpClient.isLive(),
      wipeSchedule: 'Sunday 00:00 UTC',
      timestamp: Date.now()
    };
  }
}

// Global Singleton for Worker / Node instances
export const globalPipeline = new MigrationPipeline();

