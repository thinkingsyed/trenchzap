import {
  HolderItem,
  WalletCluster,
  TimeCluster,
  FeePayerCluster,
  SameAmountCluster,
  ClusterMetrics
} from './types';
import { ParsedTxResult } from './solana-rpc';

/**
 * Normalizes timestamps that may come as:
 * - unix seconds: 1786440573
 * - unix milliseconds: 1786440573000
 * - ISO string: "2026-07-01T09:46:19+00:00"
 * Returns timestamp in UNIX SECONDS.
 */
export function normalizeTimestampToSeconds(ts: number | string | undefined | null): number | null {
  if (ts === undefined || ts === null || ts === '') return null;
  if (typeof ts === 'number') {
    return ts > 10000000000 ? Math.floor(ts / 1000) : Math.floor(ts);
  }
  if (typeof ts === 'string') {
    const numeric = Number(ts);
    if (!isNaN(numeric)) {
      return numeric > 10000000000 ? Math.floor(numeric / 1000) : Math.floor(numeric);
    }
    const parsed = Date.parse(ts);
    if (!isNaN(parsed)) {
      return Math.floor(parsed / 1000);
    }
  }
  return null;
}

/**
 * Detect if a funding source belongs to a Centralized Exchange (CEX) hot wallet.
 */
export function isCexFunding(fundingSource?: {
  funder?: string;
  funderName?: string | null;
  funderType?: string | null;
} | null): boolean {
  if (!fundingSource) return false;

  if (fundingSource.funderType) {
    const type = fundingSource.funderType.toLowerCase();
    if (
      type.includes('exchange') ||
      type.includes('cex') ||
      type.includes('centralized')
    ) {
      return true;
    }
  }

  if (fundingSource.funderName) {
    const name = fundingSource.funderName.toLowerCase();
    const cexKeywords = [
      'binance',
      'coinbase',
      'okx',
      'bybit',
      'kraken',
      'kucoin',
      'mexc',
      'gate.io',
      'gateio',
      'htx',
      'huobi',
      'bitget',
      'crypto.com',
      'robinhood',
      'exchange',
      'hot wallet',
      'cex'
    ];
    if (cexKeywords.some(keyword => name.includes(keyword))) {
      return true;
    }
  }

  return false;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export function formatCustomTime(epochSeconds: number): string {
  const d = new Date(epochSeconds * 1000);
  if (isNaN(d.getTime())) return '--';
  const month = MONTH_NAMES[d.getUTCMonth()];
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');

  return `${month} ${day}, ${hours}:${minutes}:${seconds}`;
}

const KNOWN_POOL_ADDRESSES: Record<string, string> = {
  '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1': 'Raydium Authority (AMM Pool)',
  '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P': 'Pump.fun Program Vault',
  'Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1': 'Pump.fun Raydium Vault',
  'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX': 'OpenBook DEX Vault'
};

/**
 * Analyze Top Holders and compute:
 * 1. Wallet Clusters (>= 2 wallets with identical NON-CEX funder)
 * 2. Time Clusters (>= 2 wallets with funding timestamps within 120s)
 * 3. Fee Payer Clusters (>= 2 wallets whose trades were gas-paid by same master feePayer)
 * 4. Identical Amount / Balance Clusters (>= 2 wallets holding identical token supplies)
 * 5. Cluster Metrics & Multi-Vector Risk Score
 */
export function analyzeClusters(
  holders: Array<{
    address: string;
    amount: number;
    isDev?: boolean;
    isSniper?: boolean;
    isBundler?: boolean;
    enteredAt?: number;
    fundingSource?: {
      funder: string;
      funderName?: string | null;
      funderType?: string | null;
      amount?: number;
      signature?: string;
      timestamp?: number | string;
    } | null;
  }>,
  totalSupply: number = 1000000000,
  tradesMap?: Record<string, any[]>,
  parsedTxMap?: Record<string, ParsedTxResult>,
  poolAddresses?: string[] | Set<string>
): {
  normalizedHolders: HolderItem[];
  walletClusters: WalletCluster[];
  timeClusters: TimeCluster[];
  feePayerClusters: FeePayerCluster[];
  sameAmountClusters: SameAmountCluster[];
  metrics: ClusterMetrics;
} {
  const poolSet = new Set([
    '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1', // Raydium Authority V4
    '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P', // Pump.fun Program
    'Ce6TQqeHC9p8KetsN6JsjHK7UTZk7nasjjnr7XxXp9F1', // Pump.fun Raydium Vault
    'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX'  // OpenBook DEX
  ]);

  if (poolAddresses) {
    for (const addr of poolAddresses) {
      if (addr && typeof addr === 'string') poolSet.add(addr);
    }
  }

  const normalizedHolders: HolderItem[] = holders.map(h => {
    const pct = totalSupply > 0 ? (h.amount / totalSupply) * 100 : 0;
    const trades = tradesMap ? (tradesMap[h.address] || []) : undefined;
    const buys = trades ? trades.filter((t: any) => t.type === 'buy') : undefined;
    const sells = trades ? trades.filter((t: any) => t.type === 'sell') : undefined;
    const isPool = poolSet.has(h.address);
    const poolLabel = KNOWN_POOL_ADDRESSES[h.address] || (isPool ? 'Liquidity Pool Vault' : undefined);
    const isInsider = isPool ? false : (tradesMap !== undefined ? (!trades || trades.length === 0 || !buys || buys.length === 0) : undefined);

    // Resolve initial transaction & fee payer details (from buy trade tx or funding signature)
    let initialTx: string | undefined = undefined;
    let feePayer: string | undefined = undefined;
    let feeSol: number | undefined = undefined;
    let priorityFeeSol: number | undefined = undefined;
    let computeUnits: number | undefined = undefined;
    let isMultiBuyBundle: boolean | undefined = undefined;

    if (buys && buys.length > 0 && buys[0].tx) {
      initialTx = buys[0].tx;
    } else if (h.fundingSource && h.fundingSource.signature) {
      initialTx = h.fundingSource.signature;
    }

    if (initialTx && parsedTxMap && parsedTxMap[initialTx]) {
      const pTx = parsedTxMap[initialTx];
      feePayer = pTx.feePayer;
      feeSol = pTx.feeSol;
      priorityFeeSol = pTx.priorityFeeSol ?? (pTx.feeSol ? Math.max(0, pTx.feeSol - 0.000005) : 0);
      computeUnits = pTx.computeUnits;
      isMultiBuyBundle = pTx.isMultiBuyBundle;
    } else if (h.fundingSource && h.fundingSource.funder) {
      feePayer = h.fundingSource.funder;
      feeSol = 0.000005;
      priorityFeeSol = 0;
    } else if (h.address) {
      feePayer = h.address;
      feeSol = 0.000005;
      priorityFeeSol = 0;
    }

    // Resolve Wallet Age & Freshness at entry
    let walletAgeSeconds: number | undefined = undefined;
    let walletAgeCategory: 'ULTRA_FRESH' | 'FRESH' | 'MATURE' | 'UNKNOWN' = 'UNKNOWN';

    if (h.fundingSource && h.fundingSource.timestamp) {
      const fundingTsSec = normalizeTimestampToSeconds(h.fundingSource.timestamp);
      const entryTsSec = normalizeTimestampToSeconds(h.enteredAt) || (buys && buys[0]?.timestamp ? normalizeTimestampToSeconds(buys[0].timestamp) : null);
      if (fundingTsSec && entryTsSec) {
        const ageSec = Math.max(0, entryTsSec - fundingTsSec);
        walletAgeSeconds = ageSec;
        if (ageSec <= 3600) {
          walletAgeCategory = 'ULTRA_FRESH';
        } else if (ageSec <= 86400) {
          walletAgeCategory = 'FRESH';
        } else {
          walletAgeCategory = 'MATURE';
        }
      } else if (fundingTsSec) {
        walletAgeCategory = 'MATURE';
      }
    }

    return {
      address: h.address,
      amount: h.amount,
      percentage: Number(pct.toFixed(2)),
      isDev: !!h.isDev,
      isSniper: !!h.isSniper,
      isBundler: !!h.isBundler,
      enteredAt: h.enteredAt || 0,
      fundingSource: h.fundingSource ? {
        funder: h.fundingSource.funder,
        funderName: h.fundingSource.funderName || null,
        funderType: h.fundingSource.funderType || null,
        amount: h.fundingSource.amount || 0,
        signature: h.fundingSource.signature || '',
        timestamp: h.fundingSource.timestamp || 0
      } : null,
      buysCount: buys ? buys.length : undefined,
      sellsCount: sells ? sells.length : undefined,
      totalTrades: trades ? trades.length : undefined,
      isInsider,
      isPool,
      poolLabel,
      initialTx,
      feePayer,
      feeSol,
      priorityFeeSol,
      computeUnits,
      isMultiBuyBundle,
      walletAgeSeconds,
      walletAgeCategory
    };
  });

  // ----------------------------------------------------
  // 1. WALLET CLUSTERING (>= 2 wallets with same NON-CEX funder)
  // ----------------------------------------------------
  const funderGroups = new Map<string, {
    funder: string;
    funderName: string | null;
    funderType: string | null;
    wallets: HolderItem[];
  }>();

  for (const h of normalizedHolders) {
    if (h.isPool) continue; // Exclude AMM / Liquidity Pool
    if (!h.fundingSource || !h.fundingSource.funder) continue;
    if (isCexFunding(h.fundingSource)) continue;

    const funder = h.fundingSource.funder;
    if (!funderGroups.has(funder)) {
      funderGroups.set(funder, {
        funder,
        funderName: h.fundingSource.funderName || null,
        funderType: h.fundingSource.funderType || null,
        wallets: []
      });
    }
    funderGroups.get(funder)!.wallets.push(h);
  }

  const walletClusters: WalletCluster[] = [];
  let clusterIdx = 1;

  for (const group of funderGroups.values()) {
    if (group.wallets.length >= 2) {
      const totalAmount = group.wallets.reduce((sum, w) => sum + w.amount, 0);
      const totalPercentage = Number((totalSupply > 0 ? (totalAmount / totalSupply) * 100 : 0).toFixed(2));

      walletClusters.push({
        id: `wc-${clusterIdx++}`,
        funder: group.funder,
        funderName: group.funderName,
        funderType: group.funderType,
        walletCount: group.wallets.length,
        totalAmount,
        totalPercentage,
        wallets: group.wallets.map(w => ({
          address: w.address,
          amount: w.amount,
          percentage: w.percentage,
          isSniper: w.isSniper,
          isBundler: w.isBundler,
          isDev: w.isDev,
          isInsider: w.isInsider,
          buysCount: w.buysCount,
          sellsCount: w.sellsCount
        }))
      });
    }
  }
  walletClusters.sort((a, b) => b.totalAmount - a.totalAmount);

  // ----------------------------------------------------
  // 2. TIME-BASED CLUSTERING (Within 120s window)
  // ----------------------------------------------------
  interface TimedHolder {
    holder: HolderItem;
    tsSeconds: number;
  }

  const timedWallets: TimedHolder[] = [];
  for (const h of normalizedHolders) {
    if (h.isPool) continue; // Exclude AMM / Liquidity Pool
    if (!h.fundingSource || !h.fundingSource.timestamp) continue;
    const tsSec = normalizeTimestampToSeconds(h.fundingSource.timestamp);
    if (tsSec !== null && tsSec > 0) {
      timedWallets.push({
        holder: h,
        tsSeconds: tsSec
      });
    }
  }
  timedWallets.sort((a, b) => a.tsSeconds - b.tsSeconds);

  const timeClusters: TimeCluster[] = [];
  const WINDOW_SECONDS = 120;
  let timeClusterIdx = 1;
  let currentCluster: TimedHolder[] = [];

  for (let i = 0; i < timedWallets.length; i++) {
    const item = timedWallets[i];
    if (currentCluster.length === 0) {
      currentCluster.push(item);
    } else {
      const windowStart = currentCluster[0].tsSeconds;
      if (item.tsSeconds - windowStart <= WINDOW_SECONDS) {
        currentCluster.push(item);
      } else {
        if (currentCluster.length >= 2) {
          const totalAmount = currentCluster.reduce((sum, cw) => sum + cw.holder.amount, 0);
          const totalPercentage = Number((totalSupply > 0 ? (totalAmount / totalSupply) * 100 : 0).toFixed(2));
          const startSec = currentCluster[0].tsSeconds;
          const endSec = currentCluster[currentCluster.length - 1].tsSeconds;

          timeClusters.push({
            id: `tc-${timeClusterIdx++}`,
            startWindow: startSec,
            endWindow: endSec,
            startFormatted: formatCustomTime(startSec),
            endFormatted: formatCustomTime(endSec),
            walletCount: currentCluster.length,
            totalAmount,
            totalPercentage,
            wallets: currentCluster.map(cw => ({
              address: cw.holder.address,
              funder: cw.holder.fundingSource!.funder,
              timestamp: cw.tsSeconds,
              formattedTime: formatCustomTime(cw.tsSeconds),
              amount: cw.holder.amount,
              percentage: cw.holder.percentage
            }))
          });
        }
        currentCluster = [item];
      }
    }
  }

  if (currentCluster.length >= 2) {
    const totalAmount = currentCluster.reduce((sum, cw) => sum + cw.holder.amount, 0);
    const totalPercentage = Number((totalSupply > 0 ? (totalAmount / totalSupply) * 100 : 0).toFixed(2));
    const startSec = currentCluster[0].tsSeconds;
    const endSec = currentCluster[currentCluster.length - 1].tsSeconds;

    timeClusters.push({
      id: `tc-${timeClusterIdx++}`,
      startWindow: startSec,
      endWindow: endSec,
      startFormatted: formatCustomTime(startSec),
      endFormatted: formatCustomTime(endSec),
      walletCount: currentCluster.length,
      totalAmount,
      totalPercentage,
      wallets: currentCluster.map(cw => ({
        address: cw.holder.address,
        funder: cw.holder.fundingSource!.funder,
        timestamp: cw.tsSeconds,
        formattedTime: formatCustomTime(cw.tsSeconds),
        amount: cw.holder.amount,
        percentage: cw.holder.percentage
      }))
    });
  }

  // ----------------------------------------------------
  // 3. SAME-FEE-PAYER CLUSTERS (>= 2 wallets paid by same master feePayer)
  // ----------------------------------------------------
  const feePayerGroups = new Map<string, HolderItem[]>();
  for (const h of normalizedHolders) {
    if (h.isPool) continue; // Exclude AMM / Liquidity Pool
    if (!h.feePayer || h.feePayer.length < 20) continue;
    if (!feePayerGroups.has(h.feePayer)) {
      feePayerGroups.set(h.feePayer, []);
    }
    feePayerGroups.get(h.feePayer)!.push(h);
  }

  const feePayerClusters: FeePayerCluster[] = [];
  let feeClusterIdx = 1;

  for (const [payer, group] of feePayerGroups.entries()) {
    if (group.length >= 2) {
      const totalAmount = group.reduce((sum, w) => sum + w.amount, 0);
      const totalPercentage = Number((totalSupply > 0 ? (totalAmount / totalSupply) * 100 : 0).toFixed(2));
      const totalFeesPaidSol = Number(group.reduce((sum, w) => sum + (w.feeSol || 0), 0).toFixed(8));
      const isMultiBuyBundle = group.some(w => w.isMultiBuyBundle);

      feePayerClusters.push({
        id: `fpc-${feeClusterIdx++}`,
        feePayer: payer,
        walletCount: group.length,
        totalAmount,
        totalPercentage,
        totalFeesPaidSol,
        isMultiBuyBundle,
        wallets: group.map(w => ({
          address: w.address,
          amount: w.amount,
          percentage: w.percentage,
          feeSol: w.feeSol || 0,
          tx: w.initialTx,
          isSniper: w.isSniper,
          isBundler: w.isBundler,
          isDev: w.isDev,
          isInsider: w.isInsider
        }))
      });
    }
  }
  feePayerClusters.sort((a, b) => b.totalAmount - a.totalAmount);

  // ----------------------------------------------------
  // 4. SAME AMOUNT / IDENTICAL BALANCE CLUSTERS (>= 2 wallets with identical balance)
  // ----------------------------------------------------
  const balanceGroups = new Map<number, HolderItem[]>();
  for (const h of normalizedHolders) {
    if (h.isPool) continue; // Exclude AMM / Liquidity Pool
    if (!h.amount || h.amount <= 0) continue;
    // Round to 2 decimals for floating precision tolerance
    const rounded = Math.round(h.amount * 100) / 100;
    if (!balanceGroups.has(rounded)) {
      balanceGroups.set(rounded, []);
    }
    balanceGroups.get(rounded)!.push(h);
  }

  const sameAmountClusters: SameAmountCluster[] = [];
  let sameAmountIdx = 1;

  for (const [roundedAmt, group] of balanceGroups.entries()) {
    if (group.length >= 2) {
      const totalAmount = group.reduce((sum, w) => sum + w.amount, 0);
      const totalPercentage = Number((totalSupply > 0 ? (totalAmount / totalSupply) * 100 : 0).toFixed(2));
      const percentagePerWallet = group[0].percentage;

      sameAmountClusters.push({
        id: `sac-${sameAmountIdx++}`,
        amount: roundedAmt,
        percentagePerWallet,
        walletCount: group.length,
        totalAmount,
        totalPercentage,
        wallets: group.map(w => ({
          address: w.address,
          amount: w.amount,
          percentage: w.percentage,
          feePayer: w.feePayer,
          feeSol: w.feeSol,
          funder: w.fundingSource?.funder
        }))
      });
    }
  }
  sameAmountClusters.sort((a, b) => b.totalAmount - a.totalAmount);

  // ----------------------------------------------------
  // 5. METRICS & RISK LEVEL
  // ----------------------------------------------------
  const uniqueClusteredAddresses = new Set<string>();
  for (const wc of walletClusters) for (const w of wc.wallets) uniqueClusteredAddresses.add(w.address);
  for (const tc of timeClusters) for (const w of tc.wallets) uniqueClusteredAddresses.add(w.address);
  for (const fpc of feePayerClusters) for (const w of fpc.wallets) uniqueClusteredAddresses.add(w.address);
  for (const sac of sameAmountClusters) for (const w of sac.wallets) uniqueClusteredAddresses.add(w.address);

  let totalClusteredAmount = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && uniqueClusteredAddresses.has(h.address)) {
      totalClusteredAmount += h.amount;
    }
  }

  const totalClusteredPercentage = Number((totalSupply > 0 ? (totalClusteredAmount / totalSupply) * 100 : 0).toFixed(2));
  const sniperCount = normalizedHolders.filter(h => !h.isPool && h.isSniper).length;
  const bundlerCount = normalizedHolders.filter(h => !h.isPool && h.isBundler).length;
  const devHolder = normalizedHolders.find(h => !h.isPool && h.isDev);
  const devHoldingPercentage = devHolder ? Number(devHolder.percentage.toFixed(2)) : 0;

  // Top 10 % (Excluding AMM Liquidity Pool / Raydium Vault)
  const nonPoolHolders = normalizedHolders.filter(h => !h.isPool);
  const top10Percentage = Number(
    nonPoolHolders.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0).toFixed(2)
  );

  // Top 50 Sniper %
  const top50SniperPercentage = Number(
    normalizedHolders.filter(h => !h.isPool && h.isSniper).reduce((sum, h) => sum + h.percentage, 0).toFixed(2)
  );

  // Top 50 Bundler %
  const top50BundlerPercentage = Number(
    normalizedHolders.filter(h => !h.isPool && h.isBundler).reduce((sum, h) => sum + h.percentage, 0).toFixed(2)
  );

  // Shared Wallet %
  const sharedWalletAddresses = new Set<string>();
  for (const wc of walletClusters) for (const w of wc.wallets) sharedWalletAddresses.add(w.address);
  let sharedWalletAmount = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && sharedWalletAddresses.has(h.address)) sharedWalletAmount += h.amount;
  }
  const sharedWalletPercentage = Number(
    (totalSupply > 0 ? (sharedWalletAmount / totalSupply) * 100 : 0).toFixed(2)
  );

  // Same Time Window %
  const timeClusterAddresses = new Set<string>();
  for (const tc of timeClusters) for (const w of tc.wallets) timeClusterAddresses.add(w.address);
  let sameTimeWindowAmount = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && timeClusterAddresses.has(h.address)) sameTimeWindowAmount += h.amount;
  }
  const sameTimeWindowPercentage = Number(
    (totalSupply > 0 ? (sameTimeWindowAmount / totalSupply) * 100 : 0).toFixed(2)
  );

  // Same Fee Payer %
  const feePayerAddresses = new Set<string>();
  for (const fpc of feePayerClusters) for (const w of fpc.wallets) feePayerAddresses.add(w.address);
  let sameFeePayerAmount = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && feePayerAddresses.has(h.address)) sameFeePayerAmount += h.amount;
  }
  const sameFeePayerPercentage = Number(
    (totalSupply > 0 ? (sameFeePayerAmount / totalSupply) * 100 : 0).toFixed(2)
  );

  // Same Amount %
  const sameAmountAddresses = new Set<string>();
  for (const sac of sameAmountClusters) for (const w of sac.wallets) sameAmountAddresses.add(w.address);
  let sameAmountTotal = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && sameAmountAddresses.has(h.address)) sameAmountTotal += h.amount;
  }
  const sameAmountPercentage = Number(
    (totalSupply > 0 ? (sameAmountTotal / totalSupply) * 100 : 0).toFixed(2)
  );

  // High Frequency Trader %
  const hftAddresses = new Set<string>();
  for (const h of normalizedHolders) {
    if (h.isPool) continue;
    const isAuthorityOrBot =
      h.fundingSource?.funderType === 'Authority' ||
      h.fundingSource?.funderType === 'Program' ||
      h.fundingSource?.funderName?.toLowerCase().includes('authority') ||
      h.fundingSource?.funderName?.toLowerCase().includes('router') ||
      h.fundingSource?.funderName?.toLowerCase().includes('changehero');
    if (h.isSniper || h.isBundler || isAuthorityOrBot || h.isMultiBuyBundle) {
      hftAddresses.add(h.address);
    }
  }
  let hftAmount = 0;
  for (const h of normalizedHolders) {
    if (!h.isPool && hftAddresses.has(h.address)) hftAmount += h.amount;
  }
  const hftPercentage = Number(
    (totalSupply > 0 ? (hftAmount / totalSupply) * 100 : 0).toFixed(2)
  );

  // Fresh Wallet Metrics (<1 hour and <24 hours old at entry) (Excluding AMM Pool)
  const ultraFreshHolders = normalizedHolders.filter(h => !h.isPool && h.walletAgeCategory === 'ULTRA_FRESH');
  const freshHolders = normalizedHolders.filter(h => !h.isPool && (h.walletAgeCategory === 'ULTRA_FRESH' || h.walletAgeCategory === 'FRESH'));
  const ultraFreshWalletCount = ultraFreshHolders.length;
  const freshWalletCount = freshHolders.length;
  const ultraFreshSupplyTotal = ultraFreshHolders.reduce((sum, h) => sum + h.amount, 0);
  const freshSupplyTotal = freshHolders.reduce((sum, h) => sum + h.amount, 0);
  const ultraFreshSupplyPercentage = Number((totalSupply > 0 ? (ultraFreshSupplyTotal / totalSupply) * 100 : 0).toFixed(2));
  const freshSupplyPercentage = Number((totalSupply > 0 ? (freshSupplyTotal / totalSupply) * 100 : 0).toFixed(2));

  let riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' = 'LOW';
  if (
    totalClusteredPercentage >= 35 ||
    bundlerCount >= 4 ||
    top50BundlerPercentage >= 25 ||
    sameFeePayerPercentage >= 25 ||
    freshSupplyPercentage >= 35 ||
    feePayerClusters.some(f => f.isMultiBuyBundle && f.totalPercentage >= 15)
  ) {
    riskLevel = 'CRITICAL';
  } else if (
    totalClusteredPercentage >= 20 ||
    bundlerCount >= 2 ||
    sniperCount >= 3 ||
    top50SniperPercentage >= 20 ||
    sameFeePayerPercentage >= 15 ||
    sameAmountPercentage >= 15 ||
    freshSupplyPercentage >= 20
  ) {
    riskLevel = 'HIGH';
  } else if (
    totalClusteredPercentage >= 8 ||
    bundlerCount >= 1 ||
    sniperCount >= 1 ||
    feePayerClusters.length >= 1 ||
    sameAmountClusters.length >= 1 ||
    freshWalletCount >= 2
  ) {
    riskLevel = 'MEDIUM';
  }

  const insiderHolders = normalizedHolders.filter(h => !h.isPool && h.isInsider);
  const insiderCount = tradesMap !== undefined ? insiderHolders.length : undefined;
  const insiderTokensTotal = tradesMap !== undefined ? insiderHolders.reduce((sum, h) => sum + h.amount, 0) : undefined;
  const insiderPercentage = tradesMap !== undefined && totalSupply > 0
    ? Number(((insiderTokensTotal || 0) / totalSupply * 100).toFixed(2))
    : undefined;

  return {
    normalizedHolders,
    walletClusters,
    timeClusters,
    feePayerClusters,
    sameAmountClusters,
    metrics: {
      totalWalletClusters: walletClusters.length,
      totalTimeClusters: timeClusters.length,
      feePayerClustersCount: feePayerClusters.length,
      sameAmountClustersCount: sameAmountClusters.length,
      sameFeePayerPercentage,
      sameAmountPercentage,
      freshWalletCount,
      ultraFreshWalletCount,
      freshSupplyPercentage,
      ultraFreshSupplyPercentage,
      totalClusteredPercentage,
      sniperCount,
      bundlerCount,
      devHoldingPercentage,
      riskLevel,
      top10Percentage,
      top50SniperPercentage,
      top50BundlerPercentage,
      sharedWalletPercentage,
      sameTimeWindowPercentage,
      hftPercentage,
      insiderCount,
      insiderPercentage,
      insiderTokensTotal
    }
  };
}
