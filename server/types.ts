export interface FundingSource {
  funder: string;
  funderName?: string | null;
  funderType?: string | null;
  amount: number;
  signature: string;
  timestamp: number | string; // unix epoch in seconds or ms or ISO string
}

export interface HolderItem {
  address: string;
  amount: number;
  percentage: number;
  isDev: boolean;
  isSniper: boolean;
  isBundler: boolean;
  enteredAt: number;
  fundingSource?: FundingSource | null;
  // Insider & Swap tracking fields
  buysCount?: number;
  sellsCount?: number;
  totalTrades?: number;
  isInsider?: boolean; // true if holder has 0 buys recorded on pump.fun
  // Fee & Transaction tracking fields
  initialTx?: string;
  feePayer?: string;
  feeSol?: number;
  priorityFeeSol?: number;
  computeUnits?: number;
  isMultiBuyBundle?: boolean;
  isPool?: boolean;
  poolLabel?: string;
  // Wallet Age & Freshness tracking fields
  walletAgeSeconds?: number;
  walletAgeCategory?: 'ULTRA_FRESH' | 'FRESH' | 'MATURE' | 'UNKNOWN';
}

export interface WalletCluster {
  id: string;
  funder: string;
  funderName?: string | null;
  funderType?: string | null;
  walletCount: number;
  totalAmount: number;
  totalPercentage: number;
  wallets: Array<{
    address: string;
    amount: number;
    percentage: number;
    isSniper: boolean;
    isBundler: boolean;
    isDev: boolean;
    isInsider?: boolean;
    buysCount?: number;
    sellsCount?: number;
  }>;
}

export interface TimeCluster {
  id: string;
  startWindow: number;
  endWindow: number;
  startFormatted: string;
  endFormatted: string;
  walletCount: number;
  totalAmount: number;
  totalPercentage: number;
  wallets: Array<{
    address: string;
    funder: string;
    timestamp: number;
    formattedTime: string;
    amount: number;
    percentage: number;
    isInsider?: boolean;
  }>;
}

export interface FeePayerCluster {
  id: string;
  feePayer: string;
  walletCount: number;
  totalAmount: number;
  totalPercentage: number;
  totalFeesPaidSol: number;
  isMultiBuyBundle: boolean;
  wallets: Array<{
    address: string;
    amount: number;
    percentage: number;
    feeSol: number;
    tx?: string;
    isSniper: boolean;
    isBundler: boolean;
    isDev: boolean;
    isInsider?: boolean;
  }>;
}

export interface SameAmountCluster {
  id: string;
  amount: number;
  percentagePerWallet: number;
  walletCount: number;
  totalAmount: number;
  totalPercentage: number;
  wallets: Array<{
    address: string;
    amount: number;
    percentage: number;
    feePayer?: string;
    feeSol?: number;
    funder?: string;
  }>;
}

export interface InsiderAuditSummary {
  top50Analyzed: number;
  legitBuyersCount: number;
  flaggedInsidersCount: number;
  insiderSupplyPercentage: number;
  insiderTokensTotal: number;
  executionTimeMs?: number;
}

export interface ClusterMetrics {
  totalWalletClusters: number;
  totalTimeClusters: number;
  totalClusteredPercentage: number;
  sniperCount: number;
  bundlerCount: number;
  devHoldingPercentage: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  top10Percentage?: number;
  top50SniperPercentage?: number;
  top50BundlerPercentage?: number;
  sharedWalletPercentage?: number;
  sameTimeWindowPercentage?: number;
  hftPercentage?: number;
  // Fee Payer & Same Amount Metrics
  feePayerClustersCount?: number;
  sameAmountClustersCount?: number;
  sameFeePayerPercentage?: number;
  sameAmountPercentage?: number;
  // Fresh Wallet Metrics
  freshWalletCount?: number;
  ultraFreshWalletCount?: number;
  freshSupplyPercentage?: number;
  ultraFreshSupplyPercentage?: number;
  // Insider Audit Metrics
  insiderCount?: number;
  insiderPercentage?: number;
  insiderTokensTotal?: number;
}

export interface TopTweet {
  tweetId: string;
  url: string;
  author: string;
  authorUrl?: string;
  authorImageUrl?: string;
  followers?: number;
  likes?: number;
  views?: number;
  text: string;
  reason?: string;
  videoUrl?: string;
  videoPreviewImageUrl?: string;
  tweetImageUrl?: string;
}

export interface CoinNarrative {
  story: string;
  citations?: string[];
  topTweets?: TopTweet[];
  narrativeGeneratedAt?: number;
  status?: string;
}

export interface MayhemState {
  state: 'active' | 'completed' | 'pending' | string;
  mode?: 'auto' | 'manual' | string;
  complete_reason?: string;
}

export interface TokenRecord {
  mint: string;
  name: string;
  symbol: string;
  description?: string;
  image_uri?: string;
  metadata_uri?: string;
  twitter?: string;
  telegram?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  website?: string;
  creator?: string;
  created_timestamp: number; // in ms
  migrated_timestamp: number; // in ms
  bond_time_ms: number;
  
  // Market caps
  market_cap: number;
  usd_market_cap: number;
  ath_market_cap: number;
  
  // DEX / Curve pool info
  pool_address?: string;
  pump_swap_pool?: string;
  is_pumpswap?: boolean;
  bonding_curve?: string;
  
  // Verification, Cashback, Mayhem
  verified?: boolean;
  is_cashback_enabled?: boolean;
  mayhem_state?: MayhemState | null;
  
  // Lifecycle Phase & Status
  stage: 'migrated' | 'fetching_data' | 'fetching_metadata' | 'metadata_ready' | 'fetching_holders' | 'complete';
  pipeline_step: 0 | 1 | 2; // 0=0s migration, 1=60s enriched (metadata, narrative, holders, clusters, insider audit)
  migration_detected_at: number; // timestamp when ingested
  phase1_due_at?: number; // 60s enrichment due
  phase2_due_at?: number;
  
  // Enriched data
  narrative?: CoinNarrative | null;
  totalHolders?: number;
  topHolders?: HolderItem[];
  walletClusters?: WalletCluster[];
  timeClusters?: TimeCluster[];
  feePayerClusters?: FeePayerCluster[];
  sameAmountClusters?: SameAmountCluster[];
  clusterMetrics?: ClusterMetrics;
  insiderAuditSummary?: InsiderAuditSummary;
}

export interface MigrationEvent {
  mint: string;
  name: string;
  symbol: string;
  created_timestamp?: number;
  migrated_timestamp?: number;
  market_cap?: number;
  usd_market_cap?: number;
  image_uri?: string;
  pool_address?: string;
}

export interface SocketMessage {
  type: 'INIT_STATE' | 'NEW_MIGRATION' | 'METADATA_UPDATE' | 'HOLDERS_UPDATE' | 'STATS_UPDATE' | 'PING';
  data?: any;
  timestamp: number;
}

