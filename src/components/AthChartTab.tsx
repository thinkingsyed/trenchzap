import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Clock,
  Users,
  ChefHat,
  Target,
  Hourglass,
  Network,
  Layers,
  Bot,
  Globe,
  RotateCcw,
  RefreshCw,
  Filter,
  ChevronLeft,
  ChevronRight,
  Calendar,
  SlidersHorizontal,
  Coins,
  Pill
} from 'lucide-react';
import { TokenRecord, AthChartFilters } from '../types/token';
import {
  formatCompactNumber,
  formatBondDuration,
  resolveImageUrl,
  formatTimeAgo
} from '../utils/formatters';
import { DualRangeSlider } from './DualRangeSlider';
import { TerminalPadreIcon } from './TokenCard';

// Preset target MCAP benchmarks
const MCAP_THRESHOLDS = [
  { label: '25k', value: 25000 },
  { label: '50k', value: 50000 },
  { label: '100k', value: 100000 },
  { label: '250k', value: 250000 },
  { label: '500k', value: 500000 },
  { label: '1M', value: 1000000 }
];

// Helper to extract token parameter values
function getTokenParams(t: TokenRecord) {
  const bondSec = (t.bond_time_ms || 60000) / 1000;
  const top10 = t.clusterMetrics?.top10Percentage ?? (t.topHolders ? t.topHolders.slice(0, 10).reduce((acc, h) => acc + h.percentage, 0) : 0);
  const devHolding = t.clusterMetrics?.devHoldingPercentage ?? (t.topHolders?.find((h) => h.isDev)?.percentage ?? 0);
  const sniper = t.clusterMetrics?.top50SniperPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isSniper).reduce((s, h) => s + h.percentage, 0) : 0);
  const timeFund = t.clusterMetrics?.sameTimeWindowPercentage ?? (t.timeClusters ? t.timeClusters.reduce((s, c) => s + c.totalPercentage, 0) : 0);
  const sharedFund = t.clusterMetrics?.sharedWalletPercentage ?? (t.walletClusters ? t.walletClusters.reduce((s, c) => s + c.totalPercentage, 0) : 0);
  const bundler = t.clusterMetrics?.top50BundlerPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isBundler).reduce((s, h) => s + h.percentage, 0) : 0);
  const bots = t.clusterMetrics?.hftPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isSniper || h.isBundler).reduce((s, h) => s + h.percentage, 0) : 0);
  const insider = t.clusterMetrics?.insiderPercentage ??
    t.insiderAuditSummary?.insiderSupplyPercentage ??
    (t.topHolders ? t.topHolders.filter((h) => h.isInsider).reduce((s, h) => s + h.percentage, 0) : 0);

  return {
    bondSec,
    top10,
    devHolding,
    sniper,
    timeFund,
    sharedFund,
    bundler,
    bots,
    insider
  };
}

function getTokenAthMarketCap(t: TokenRecord): number {
  return t.ath_market_cap || t.usd_market_cap || (t.market_cap * 150) || 0;
}

// Inline Social Icons matching the rest of the application
const XIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 24.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
  </svg>
);

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
  </svg>
);

const YouTubeIcon: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

interface AthChartTabProps {
  tokens: TokenRecord[];
  sessionToken?: string | null;
  onInspectClusters: (token: TokenRecord) => void;
  onRefreshAth?: () => Promise<void>;
}

const DEFAULT_FILTERS: AthChartFilters = {
  timeToMigrateMinSec: 0,
  timeToMigrateMaxSec: 7200,
  top10MinPct: 0,
  top10MaxPct: 100,
  devHoldingMinPct: 0,
  devHoldingMaxPct: 100,
  sniperMinPct: 0,
  sniperMaxPct: 100,
  timeBasedFundingMinPct: 0,
  timeBasedFundingMaxPct: 100,
  sharedWalletMinPct: 0,
  sharedWalletMaxPct: 100,
  bundlerMinPct: 0,
  bundlerMaxPct: 100,
  botsMinPct: 0,
  botsMaxPct: 100,
  insiderMinPct: 0,
  insiderMaxPct: 100,
  hasTwitter: false,
  hasTelegram: false,
  hasWebsite: false,
  hasInstagram: false,
  hasTiktok: false,
  hasYoutube: false
};


// Helper to compute strictly "nice round numbers" step for linear scale
function getNiceLinearStep(range: number, targetCount: number = 5): number {
  if (range <= 0) return 10000;
  const rawStep = range / targetCount;
  const exponent = Math.floor(Math.log10(rawStep));
  const fraction = rawStep / Math.pow(10, exponent);

  let niceFraction: number;
  if (fraction <= 1.2) niceFraction = 1;
  else if (fraction <= 2.2) niceFraction = 2;
  else if (fraction <= 3.0) niceFraction = 2.5;
  else if (fraction <= 6.0) niceFraction = 5;
  else niceFraction = 10;

  return Math.max(1000, niceFraction * Math.pow(10, exponent));
}

export const AthChartTab: React.FC<AthChartTabProps> = ({
  tokens,
  sessionToken,
  onInspectClusters,
  onRefreshAth
}) => {
  const [filters, setFilters] = useState<AthChartFilters>(DEFAULT_FILTERS);
  const [selectedMcapThreshold, setSelectedMcapThreshold] = useState<number | null>(null);
  const [scaleMode, setScaleMode] = useState<'linear' | 'log'>('linear');
  const [selectedUtcDayOffset, setSelectedUtcDayOffset] = useState<number>(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshedTodayTokens, setRefreshedTodayTokens] = useState<TokenRecord[] | null>(null);
  const [refreshedHistoricalTokens, setRefreshedHistoricalTokens] = useState<TokenRecord[] | null>(null);
  const [historicalTokens, setHistoricalTokens] = useState<TokenRecord[] | null>(null);
  const [isLoadingHistorical, setIsLoadingHistorical] = useState(false);
  const [hoveredToken, setHoveredToken] = useState<TokenRecord | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);

  // When viewing Today (offset 0), use live tokens or refreshed today tokens.
  // When viewing a historical day (offset < 0), use only historical tokens for that day,
  // unloading other days from memory for optimal client performance.
  const activeTokensList = useMemo(() => {
    if (selectedUtcDayOffset === 0) {
      if (refreshedTodayTokens && refreshedTodayTokens.length > 0) {
        const refreshedMap = new Map<string, TokenRecord>();
        for (const t of refreshedTodayTokens) {
          refreshedMap.set(t.mint, t);
        }
        return tokens.map((t) => refreshedMap.get(t.mint) ?? t);
      }
      return tokens;
    }
    if (refreshedHistoricalTokens && refreshedHistoricalTokens.length > 0) {
      const refreshedMap = new Map<string, TokenRecord>();
      for (const t of refreshedHistoricalTokens) {
        refreshedMap.set(t.mint, t);
      }
      return (historicalTokens ?? []).map((t) => refreshedMap.get(t.mint) ?? t);
    }
    return historicalTokens ?? [];
  }, [selectedUtcDayOffset, refreshedTodayTokens, tokens, refreshedHistoricalTokens, historicalTokens]);

  // Hovered Token Calculated Parameters (matching TokenCard.tsx)
  const hoveredParams = useMemo(() => {
    if (!hoveredToken) return null;

    const bondDurationMs =
      hoveredToken.bond_time_ms ||
      Math.max(1000, (hoveredToken.migrated_timestamp || Date.now()) - (hoveredToken.created_timestamp || Date.now()));
    const bondDurationInfo = formatBondDuration(bondDurationMs);

    const devHoldingPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.devHoldingPercentage ??
            hoveredToken.topHolders?.find((h) => h.isDev)?.percentage ??
            0).toFixed(1)
        )
      )
    );

    const top10Pct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.top10Percentage ??
            (hoveredToken.topHolders
              ? hoveredToken.topHolders.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0)
              : hoveredToken.clusterMetrics?.totalClusteredPercentage || 38.5)
          ).toFixed(1)
        )
      )
    );

    const top50SniperPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.top50SniperPercentage ??
            (hoveredToken.topHolders
              ? hoveredToken.topHolders.filter((h) => h.isSniper).reduce((sum, h) => sum + h.percentage, 0)
              : (hoveredToken.clusterMetrics?.sniperCount || 0) * 2.8)
          ).toFixed(1)
        )
      )
    );

    const top50BundlerPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.top50BundlerPercentage ??
            (hoveredToken.topHolders
              ? hoveredToken.topHolders.filter((h) => h.isBundler).reduce((sum, h) => sum + h.percentage, 0)
              : (hoveredToken.clusterMetrics?.bundlerCount || 0) * 3.5)
          ).toFixed(1)
        )
      )
    );

    const sharedWalletPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.sharedWalletPercentage ??
            (hoveredToken.walletClusters && hoveredToken.walletClusters.length > 0
              ? hoveredToken.walletClusters.reduce((sum, c) => sum + c.totalPercentage, 0)
              : Math.round((hoveredToken.clusterMetrics?.totalClusteredPercentage || 24) * 0.6))
          ).toFixed(1)
        )
      )
    );

    const sameTimeWindowPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.sameTimeWindowPercentage ??
            (hoveredToken.timeClusters && hoveredToken.timeClusters.length > 0
              ? hoveredToken.timeClusters.reduce((sum, c) => sum + c.totalPercentage, 0)
              : Math.round((hoveredToken.clusterMetrics?.totalClusteredPercentage || 24) * 0.4))
          ).toFixed(1)
        )
      )
    );

    const hftPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.hftPercentage ??
            (hoveredToken.topHolders
              ? hoveredToken.topHolders
                  .filter((h) => h.isSniper || h.isBundler || h.fundingSource?.funderType === 'Authority')
                  .reduce((sum, h) => sum + h.percentage, 0)
              : Math.max(top50SniperPct, top50BundlerPct))
          ).toFixed(1)
        )
      )
    );

    const insiderPct = Math.min(
      100,
      Math.max(
        0,
        Number(
          (hoveredToken.clusterMetrics?.insiderPercentage ??
            hoveredToken.insiderAuditSummary?.insiderSupplyPercentage ??
            (hoveredToken.topHolders
              ? hoveredToken.topHolders.filter((h) => h.isInsider).reduce((sum, h) => sum + h.percentage, 0)
              : 0)
          ).toFixed(1)
        )
      )
    );

    const isVerified = Boolean(hoveredToken.verified);
    const isCashback = Boolean(hoveredToken.is_cashback_enabled);

    return {
      bondDurationFormatted: bondDurationInfo.formatted,
      devHoldingPct,
      top10Pct,
      top50SniperPct,
      top50BundlerPct,
      sharedWalletPct,
      sameTimeWindowPct,
      hftPct,
      insiderPct,
      isVerified,
      isCashback
    };
  }, [hoveredToken]);

  // Handle smooth node hover without flickering
  const handleNodeMouseEnter = (token: TokenRecord, e: React.MouseEvent) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setHoveredToken(token);
    const rect = chartRef.current?.getBoundingClientRect();
    if (rect) {
      setTooltipPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      });
    }
  };

  const handleNodeMouseLeave = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredToken(null);
      setTooltipPos(null);
    }, 200);
  };

  const handleCardMouseEnter = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const handleCardMouseLeave = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }
    closeTimeoutRef.current = setTimeout(() => {
      setHoveredToken(null);
      setTooltipPos(null);
    }, 200);
  };

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  const getTooltipStyle = (): React.CSSProperties => {
    if (!tooltipPos || !chartRef.current) {
      return { left: 10, top: 10 };
    }
    const chartWidth = chartRef.current.clientWidth;
    const chartHeight = chartRef.current.clientHeight;
    const cardWidth = 260;
    const cardHeight = 200;

    // Place card to the side of cursor/dot so the mouse pointer and the point are ALWAYS visible
    let left = tooltipPos.x + 14;
    if (left + cardWidth > chartWidth - 10) {
      left = tooltipPos.x - cardWidth - 14;
    }
    left = Math.max(10, Math.min(left, chartWidth - cardWidth - 10));

    // Vertically center with cursor, clamped within container
    let top = tooltipPos.y - cardHeight / 2;
    top = Math.max(10, Math.min(top, chartHeight - cardHeight - 10));

    return { left, top };
  };

  // Selected UTC Day Boundaries (00:00 UTC to 00:00 UTC+24)
  const { startUtc, endUtc, dateLabel } = useMemo(() => {
    const now = new Date();
    const targetDate = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + selectedUtcDayOffset,
      0, 0, 0, 0
    ));

    const start = targetDate.getTime();
    const end = start + 24 * 3600 * 1000;

    const label = selectedUtcDayOffset === 0
      ? `Today (${targetDate.toISOString().slice(0, 10)} UTC)`
      : selectedUtcDayOffset === -1
      ? `Yesterday (${targetDate.toISOString().slice(0, 10)} UTC)`
      : `${targetDate.toISOString().slice(0, 10)} UTC`;

    return { startUtc: start, endUtc: end, dateLabel: label };
  }, [selectedUtcDayOffset]);

  // Dynamically load historical day tokens on-demand from SQLite when user navigates past days
  useEffect(() => {
    if (selectedUtcDayOffset === 0) {
      // Return to Today: clear historical tokens to free memory and resume live stream tokens
      setHistoricalTokens(null);
      setRefreshedHistoricalTokens(null);
      setIsLoadingHistorical(false);
      return;
    }

    let isMounted = true;
    setIsLoadingHistorical(true);
    // Unload previous day's data immediately from state to maintain minimal memory usage
    setHistoricalTokens(null);
    setRefreshedHistoricalTokens(null);

    const fetchHistoricalDayTokens = async () => {
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (sessionToken) {
          headers['Authorization'] = `Bearer ${sessionToken}`;
        }
        const res = await fetch(`/api/tokens?start=${startUtc}&end=${endUtc}`, {
          headers,
          credentials: 'include'
        });
        if (res.ok && isMounted) {
          const data = (await res.json()) as any;
          if (data && Array.isArray(data.tokens)) {
            setHistoricalTokens(data.tokens);
          } else {
            setHistoricalTokens([]);
          }
        }
      } catch (err) {
        console.warn(`[ATH Chart] Failed to load historical tokens for ${dateLabel}:`, err);
        if (isMounted) setHistoricalTokens([]);
      } finally {
        if (isMounted) setIsLoadingHistorical(false);
      }
    };

    fetchHistoricalDayTokens();

    return () => {
      isMounted = false;
    };
  }, [selectedUtcDayOffset, startUtc, endUtc, sessionToken]);

  // Refresh ATH Market Caps in chunked batches of 20 to strictly respect Cloudflare's subrequest limits
  const fetchFreshAth = async () => {
    setIsRefreshing(true);
    try {
      const currentList = activeTokensList;
      if (!currentList || currentList.length === 0) return;

      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }

      const chunkSize = 20;
      const mintChunks: string[][] = [];
      for (let i = 0; i < currentList.length; i += chunkSize) {
        mintChunks.push(currentList.slice(i, i + chunkSize).map((t) => t.mint));
      }

      // Execute chunked refresh requests in parallel batches
      const allRefreshedTokensMap = new Map<string, TokenRecord>();

      await Promise.allSettled(
        mintChunks.map(async (mints) => {
          try {
            const url = selectedUtcDayOffset === 0
              ? '/api/tokens/refresh-ath'
              : `/api/tokens/refresh-ath?start=${startUtc}&end=${endUtc}`;

            const res = await fetch(url, {
              method: 'POST',
              headers,
              credentials: 'include',
              body: JSON.stringify({ mints })
            });

            if (res.ok) {
              const data = (await res.json()) as any;
              if (data && Array.isArray(data.tokens)) {
                for (const t of data.tokens) {
                  if (t && t.mint) allRefreshedTokensMap.set(t.mint, t);
                }
              }
            }
          } catch (err) {
            console.warn('[ATH Chart] Chunk refresh error:', err);
          }
        })
      );

      if (allRefreshedTokensMap.size > 0) {
        const mergedList = currentList.map((t) => allRefreshedTokensMap.get(t.mint) ?? t);
        if (selectedUtcDayOffset === 0) {
          setRefreshedTodayTokens(mergedList);
        } else {
          setRefreshedHistoricalTokens(mergedList);
        }
      }
    } catch (e) {
      console.warn('[ATH Chart] Failed to refresh ATH:', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchFreshAth();
  }, [selectedUtcDayOffset]);

  // Filter out mayhem, un-enriched tokens, and USDC contract
  const validTokens = useMemo(() => {
    return activeTokensList.filter((t) => {
      if (t.mint === 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v') return false;
      if (t.mayhem_state && Boolean(t.mayhem_state.state)) return false;
      if ((t as any).is_mayhem || (t as any).mayhem) return false;
      const isComplete = t.stage === 'complete' || (t.market_cap > 0 && t.symbol !== 'PUMP');
      const isNotPump = t.symbol !== 'PUMP' && t.name !== 'Migrated Token';
      return isComplete && isNotPump;
    });
  }, [activeTokensList]);

  // Apply all Parameter Filters & Socials Checkboxes
  const filteredTokens = useMemo(() => {
    return validTokens.filter((t) => {
      // 1. time to migrate (seconds)
      const bondSec = (t.bond_time_ms || 60000) / 1000;
      if (bondSec < filters.timeToMigrateMinSec) return false;
      if (filters.timeToMigrateMaxSec < 7200 && bondSec > filters.timeToMigrateMaxSec) return false;

      // 2. TOP 10 percentage
      const top10 = t.clusterMetrics?.top10Percentage ?? (t.topHolders ? t.topHolders.slice(0, 10).reduce((acc, h) => acc + h.percentage, 0) : 0);
      if (top10 < filters.top10MinPct || top10 > filters.top10MaxPct) return false;

      // 3. Dev Holding percentage
      const devHold = t.clusterMetrics?.devHoldingPercentage ?? (t.topHolders?.find((h) => h.isDev)?.percentage ?? 0);
      if (devHold < filters.devHoldingMinPct || devHold > filters.devHoldingMaxPct) return false;

      // 4. Sniper Holding percentage
      const sniper = t.clusterMetrics?.top50SniperPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isSniper).reduce((s, h) => s + h.percentage, 0) : 0);
      if (sniper < filters.sniperMinPct || sniper > filters.sniperMaxPct) return false;

      // 5. Time based Funding percentage
      const timeFund = t.clusterMetrics?.sameTimeWindowPercentage ?? (t.timeClusters ? t.timeClusters.reduce((s, c) => s + c.totalPercentage, 0) : 0);
      if (timeFund < filters.timeBasedFundingMinPct || timeFund > filters.timeBasedFundingMaxPct) return false;

      // 6. Shared Wallet Funding percentage
      const sharedFund = t.clusterMetrics?.sharedWalletPercentage ?? (t.walletClusters ? t.walletClusters.reduce((s, c) => s + c.totalPercentage, 0) : 0);
      if (sharedFund < filters.sharedWalletMinPct || sharedFund > filters.sharedWalletMaxPct) return false;

      // 7. Bundler percentage
      const bundler = t.clusterMetrics?.top50BundlerPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isBundler).reduce((s, h) => s + h.percentage, 0) : 0);
      if (bundler < filters.bundlerMinPct || bundler > filters.bundlerMaxPct) return false;

      // 8. Bots percentage
      const bots = t.clusterMetrics?.hftPercentage ?? (t.topHolders ? t.topHolders.filter((h) => h.isSniper || h.isBundler).reduce((s, h) => s + h.percentage, 0) : 0);
      if (bots < filters.botsMinPct || bots > filters.botsMaxPct) return false;

      // 9. Insider Supply percentage (0-buy insiders)
      const insider = t.clusterMetrics?.insiderPercentage ??
        t.insiderAuditSummary?.insiderSupplyPercentage ??
        (t.topHolders ? t.topHolders.filter((h) => h.isInsider).reduce((s, h) => s + h.percentage, 0) : 0);
      if (insider < filters.insiderMinPct || insider > filters.insiderMaxPct) return false;

      // 10. Socials & Website Checkbox Filters
      if (filters.hasTwitter && (!t.twitter || !t.twitter.trim())) return false;
      if (filters.hasTelegram && (!t.telegram || !t.telegram.trim())) return false;
      if (filters.hasWebsite && (!t.website || !t.website.trim())) return false;
      if (filters.hasInstagram && (!t.instagram || !t.instagram.trim())) return false;
      if (filters.hasTiktok && (!t.tiktok || !t.tiktok.trim())) return false;
      if (filters.hasYoutube && (!t.youtube || !t.youtube.trim())) return false;

      return true;
    });
  }, [validTokens, filters]);

  // Raw tokens for the selected UTC day (unfiltered by parameter ranges)
  const rawDayTokens = useMemo(() => {
    return validTokens.filter((t) => {
      const ts = t.migrated_timestamp || t.migration_detected_at || 0;
      return ts >= startUtc && ts < endUtc;
    });
  }, [validTokens, startUtc, endUtc]);

  // Filter by UTC day span (filtered tokens)
  const dayTokens = useMemo(() => {
    return filteredTokens.filter((t) => {
      const ts = t.migrated_timestamp || t.migration_detected_at || 0;
      return ts >= startUtc && ts < endUtc;
    });
  }, [filteredTokens, startUtc, endUtc]);

  // Tokens from the active day filtered ONLY by the "time to migrate" range
  const timeFilteredTokens = useMemo(() => {
    const sourceList = rawDayTokens.length > 0 ? rawDayTokens : validTokens;
    return sourceList.filter((t) => {
      const bondSec = (t.bond_time_ms || 60000) / 1000;
      if (bondSec < filters.timeToMigrateMinSec) return false;
      if (filters.timeToMigrateMaxSec < 7200 && bondSec > filters.timeToMigrateMaxSec) return false;
      return true;
    });
  }, [rawDayTokens, validTokens, filters.timeToMigrateMinSec, filters.timeToMigrateMaxSec]);

  // Tokens meeting or exceeding the selected ATH MCAP threshold AFTER filtering by time to migrate
  const tokensAboveThreshold = useMemo(() => {
    if (!selectedMcapThreshold) return [];
    return timeFilteredTokens.filter((t) => getTokenAthMarketCap(t) >= selectedMcapThreshold);
  }, [selectedMcapThreshold, timeFilteredTokens]);

  // Tightest safe lower (minimum) and upper (maximum) bounds for each parameter based on tokens >= threshold within the time-to-migrate filter
  const { safeMinBounds, safeMaxBounds } = useMemo(() => {
    if (!selectedMcapThreshold || tokensAboveThreshold.length === 0) {
      return {
        safeMinBounds: {
          top10MinPct: 0,
          devHoldingMinPct: 0,
          sniperMinPct: 0,
          timeBasedFundingMinPct: 0,
          sharedWalletMinPct: 0,
          bundlerMinPct: 0,
          botsMinPct: 0,
          insiderMinPct: 0
        },
        safeMaxBounds: {
          top10MaxPct: 100,
          devHoldingMaxPct: 100,
          sniperMaxPct: 100,
          timeBasedFundingMaxPct: 100,
          sharedWalletMaxPct: 100,
          bundlerMaxPct: 100,
          botsMaxPct: 100,
          insiderMaxPct: 100
        }
      };
    }

    let minTop10 = 100, maxTop10 = 0;
    let minDev = 100, maxDev = 0;
    let minSniper = 100, maxSniper = 0;
    let minTimeFund = 100, maxTimeFund = 0;
    let minShared = 100, maxShared = 0;
    let minBundler = 100, maxBundler = 0;
    let minBots = 100, maxBots = 0;
    let minInsider = 100, maxInsider = 0;

    for (const t of tokensAboveThreshold) {
      const p = getTokenParams(t);
      if (p.top10 < minTop10) minTop10 = p.top10;
      if (p.top10 > maxTop10) maxTop10 = p.top10;

      if (p.devHolding < minDev) minDev = p.devHolding;
      if (p.devHolding > maxDev) maxDev = p.devHolding;

      if (p.sniper < minSniper) minSniper = p.sniper;
      if (p.sniper > maxSniper) maxSniper = p.sniper;

      if (p.timeFund < minTimeFund) minTimeFund = p.timeFund;
      if (p.timeFund > maxTimeFund) maxTimeFund = p.timeFund;

      if (p.sharedFund < minShared) minShared = p.sharedFund;
      if (p.sharedFund > maxShared) maxShared = p.sharedFund;

      if (p.bundler < minBundler) minBundler = p.bundler;
      if (p.bundler > maxBundler) maxBundler = p.bundler;

      if (p.bots < minBots) minBots = p.bots;
      if (p.bots > maxBots) maxBots = p.bots;

      if (p.insider < minInsider) minInsider = p.insider;
      if (p.insider > maxInsider) maxInsider = p.insider;
    }

    return {
      safeMinBounds: {
        top10MinPct: Math.max(0, Math.floor(minTop10)),
        devHoldingMinPct: Math.max(0, Math.floor(minDev)),
        sniperMinPct: Math.max(0, Math.floor(minSniper)),
        timeBasedFundingMinPct: Math.max(0, Math.floor(minTimeFund)),
        sharedWalletMinPct: Math.max(0, Math.floor(minShared)),
        bundlerMinPct: Math.max(0, Math.floor(minBundler)),
        botsMinPct: Math.max(0, Math.floor(minBots)),
        insiderMinPct: Math.max(0, Math.floor(minInsider))
      },
      safeMaxBounds: {
        top10MaxPct: Math.min(100, Math.ceil(maxTop10)),
        devHoldingMaxPct: Math.min(100, Math.ceil(maxDev)),
        sniperMaxPct: Math.min(100, Math.ceil(maxSniper)),
        timeBasedFundingMaxPct: Math.min(100, Math.ceil(maxTimeFund)),
        sharedWalletMaxPct: Math.min(100, Math.ceil(maxShared)),
        bundlerMaxPct: Math.min(100, Math.ceil(maxBundler)),
        botsMaxPct: Math.min(100, Math.ceil(maxBots)),
        insiderMaxPct: Math.min(100, Math.ceil(maxInsider))
      }
    };
  }, [selectedMcapThreshold, tokensAboveThreshold]);

  // Handle selecting / toggling MCAP threshold preset and immediately reducing/tightening safe limits for tokens in time window
  const handleSelectMcapThreshold = (mcap: number | null) => {
    if (mcap === null || selectedMcapThreshold === mcap) {
      setSelectedMcapThreshold(null);
      return;
    }

    setSelectedMcapThreshold(mcap);

    const targetTokens = timeFilteredTokens.filter((t) => getTokenAthMarketCap(t) >= mcap);

    if (targetTokens.length === 0) {
      return;
    }

    let minTop10 = 100, maxTop10 = 0;
    let minDev = 100, maxDev = 0;
    let minSniper = 100, maxSniper = 0;
    let minTimeFund = 100, maxTimeFund = 0;
    let minShared = 100, maxShared = 0;
    let minBundler = 100, maxBundler = 0;
    let minBots = 100, maxBots = 0;
    let minInsider = 100, maxInsider = 0;

    for (const t of targetTokens) {
      const p = getTokenParams(t);
      if (p.top10 < minTop10) minTop10 = p.top10;
      if (p.top10 > maxTop10) maxTop10 = p.top10;

      if (p.devHolding < minDev) minDev = p.devHolding;
      if (p.devHolding > maxDev) maxDev = p.devHolding;

      if (p.sniper < minSniper) minSniper = p.sniper;
      if (p.sniper > maxSniper) maxSniper = p.sniper;

      if (p.timeFund < minTimeFund) minTimeFund = p.timeFund;
      if (p.timeFund > maxTimeFund) maxTimeFund = p.timeFund;

      if (p.sharedFund < minShared) minShared = p.sharedFund;
      if (p.sharedFund > maxShared) maxShared = p.sharedFund;

      if (p.bundler < minBundler) minBundler = p.bundler;
      if (p.bundler > maxBundler) maxBundler = p.bundler;

      if (p.bots < minBots) minBots = p.bots;
      if (p.bots > maxBots) maxBots = p.bots;

      if (p.insider < minInsider) minInsider = p.insider;
      if (p.insider > maxInsider) maxInsider = p.insider;
    }

    setFilters((prev) => ({
      ...prev,
      top10MinPct: Math.max(0, Math.floor(minTop10)),
      top10MaxPct: Math.min(100, Math.ceil(maxTop10)),
      devHoldingMinPct: Math.max(0, Math.floor(minDev)),
      devHoldingMaxPct: Math.min(100, Math.ceil(maxDev)),
      sniperMinPct: Math.max(0, Math.floor(minSniper)),
      sniperMaxPct: Math.min(100, Math.ceil(maxSniper)),
      timeBasedFundingMinPct: Math.max(0, Math.floor(minTimeFund)),
      timeBasedFundingMaxPct: Math.min(100, Math.ceil(maxTimeFund)),
      sharedWalletMinPct: Math.max(0, Math.floor(minShared)),
      sharedWalletMaxPct: Math.min(100, Math.ceil(maxShared)),
      bundlerMinPct: Math.max(0, Math.floor(minBundler)),
      bundlerMaxPct: Math.min(100, Math.ceil(maxBundler)),
      botsMinPct: Math.max(0, Math.floor(minBots)),
      botsMaxPct: Math.min(100, Math.ceil(maxBots)),
      insiderMinPct: Math.max(0, Math.floor(minInsider)),
      insiderMaxPct: Math.min(100, Math.ceil(maxInsider))
    }));
  };

  // Strict 3-Hour X-Axis Ticks (00:00 to 24:00 UTC)
  const xTicks = useMemo(() => {
    const ticks: { timestamp: number; label: string }[] = [];
    for (let h = 0; h <= 24; h += 3) {
      const tickTs = startUtc + h * 3600 * 1000;
      const hStr = h < 10 ? `0${h}` : `${h}`;
      const label = h === 24 ? '00:00 +24h' : `${hStr}:00 UTC`;
      ticks.push({ timestamp: tickTs, label });
    }
    return ticks;
  }, [startUtc]);

  // Strictly round numbers for Y-Axis
  const { yTicks, minY, maxY, getYCoord } = useMemo(() => {
    let maxVal = 50000;
    for (const t of (dayTokens.length > 0 ? dayTokens : filteredTokens)) {
      const y = t.ath_market_cap || t.usd_market_cap || (t.market_cap * 150) || 50000;
      if (y > maxVal) maxVal = y;
    }

    const height = 480;
    const padTop = 30;
    const padBottom = 40;
    const plotHeight = height - padTop - padBottom;

    if (scaleMode === 'linear') {
      const step = getNiceLinearStep(maxVal, 5);
      const roundedMax = Math.ceil(maxVal / step) * step;
      const ticks: number[] = [];
      for (let v = 0; v <= roundedMax + step * 0.0001; v += step) {
        ticks.push(Math.round(v));
      }

      const coordFn = (val: number) => {
        const norm = Math.max(0, Math.min(1, val / roundedMax));
        return height - padBottom - norm * plotHeight;
      };

      return {
        yTicks: ticks,
        minY: 0,
        maxY: roundedMax,
        getYCoord: coordFn
      };
    } else {
      const logMin = 10000;
      let logMax = 100000;
      if (maxVal > 50000000) logMax = 100000000;
      else if (maxVal > 10000000) logMax = 50000000;
      else if (maxVal > 5000000) logMax = 10000000;
      else if (maxVal > 1000000) logMax = 5000000;
      else if (maxVal > 500000) logMax = 1000000;
      else if (maxVal > 100000) logMax = 500000;
      else logMax = 100000;

      const candidateTicks = [10000, 25000, 50000, 100000, 250000, 500000, 1000000, 2500000, 5000000, 10000000, 25000000, 50000000, 100000000];
      const ticks = candidateTicks.filter((t) => t >= logMin && t <= logMax);

      const minLogVal = Math.log10(logMin);
      const logRange = Math.log10(logMax) - minLogVal;

      const coordFn = (val: number) => {
        const clamped = Math.max(logMin, Math.min(logMax, val));
        const norm = (Math.log10(clamped) - minLogVal) / logRange;
        return height - padBottom - norm * plotHeight;
      };

      return {
        yTicks: ticks,
        minY: logMin,
        maxY: logMax,
        getYCoord: coordFn
      };
    }
  }, [dayTokens, filteredTokens, scaleMode]);

  // SVG Dimension Constants
  const width = 1000;
  const height = 480;
  const padLeft = 85;
  const padRight = 45;
  const padTop = 30;
  const padBottom = 40;
  const plotWidth = width - padLeft - padRight;

  const getXCoord = (timestampMs: number) => {
    const clamped = Math.max(startUtc, Math.min(endUtc, timestampMs));
    const pct = (clamped - startUtc) / (24 * 3600 * 1000);
    return padLeft + pct * plotWidth;
  };

  const updateRange = (key: keyof AthChartFilters, val: number) => {
    let numVal = Number(val);
    if (selectedMcapThreshold && key in safeMinBounds) {
      const ceilLimit = (safeMinBounds as any)[key] ?? 100;
      if (numVal > ceilLimit) {
        numVal = ceilLimit;
      }
    }
    if (selectedMcapThreshold && key in safeMaxBounds) {
      const floorLimit = (safeMaxBounds as any)[key] ?? 0;
      if (numVal < floorLimit) {
        numVal = floorLimit;
      }
    }
    setFilters((prev) => ({ ...prev, [key]: numVal }));
  };

  const toggleCheckbox = (key: keyof AthChartFilters) => {
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const isFilterActive =
    selectedMcapThreshold !== null ||
    filters.timeToMigrateMinSec > 0 ||
    filters.timeToMigrateMaxSec < 7200 ||
    filters.top10MinPct > 0 ||
    filters.top10MaxPct < 100 ||
    filters.devHoldingMinPct > 0 ||
    filters.devHoldingMaxPct < 100 ||
    filters.sniperMinPct > 0 ||
    filters.sniperMaxPct < 100 ||
    filters.timeBasedFundingMinPct > 0 ||
    filters.timeBasedFundingMaxPct < 100 ||
    filters.sharedWalletMinPct > 0 ||
    filters.sharedWalletMaxPct < 100 ||
    filters.bundlerMinPct > 0 ||
    filters.bundlerMaxPct < 100 ||
    filters.botsMinPct > 0 ||
    filters.botsMaxPct < 100 ||
    filters.insiderMinPct > 0 ||
    filters.insiderMaxPct < 100 ||
    filters.hasTwitter ||
    filters.hasTelegram ||
    filters.hasWebsite ||
    filters.hasInstagram ||
    filters.hasTiktok ||
    filters.hasYoutube;

  return (
    <div className="flex flex-col gap-3 w-full font-mono select-none" ref={containerRef}>
      
      {/* Top Controls Toolbar: Date Navigator, Scale Switcher, Counter & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#232630] bg-[#12141c] p-2.5 sm:p-3 shadow-lg flex-shrink-0">
        
        {/* Left: Date Navigator & Scale Switcher */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          {/* UTC Day Switcher */}
          <div className="flex items-center rounded-xl border border-neutral-700 bg-[#0d0e15] p-1 text-xs">
            <button
              onClick={() => setSelectedUtcDayOffset((prev) => prev - 1)}
              className="p-1.5 text-neutral-300 hover:text-white rounded hover:bg-neutral-800 transition-colors focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none"
              aria-label="Previous UTC Day"
              title="Previous UTC Day"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1.5 px-2.5 text-xs font-bold text-white whitespace-nowrap">
              <Calendar className="h-3.5 w-3.5 text-solana-cyan" aria-hidden="true" />
              <span>{dateLabel}</span>
            </div>
            <button
              onClick={() => setSelectedUtcDayOffset((prev) => Math.min(0, prev + 1))}
              disabled={selectedUtcDayOffset === 0}
              className={`p-1.5 rounded transition-colors focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none ${
                selectedUtcDayOffset === 0
                  ? 'text-neutral-600 cursor-not-allowed'
                  : 'text-neutral-300 hover:text-white hover:bg-neutral-800'
              }`}
              aria-label="Next UTC Day"
              title="Next UTC Day"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Scale Switcher */}
          <div className="flex items-center rounded-xl border border-neutral-700 bg-[#0d0e15] p-1 text-xs font-bold" role="group" aria-label="Chart scale mode">
            <button
              onClick={() => setScaleMode('linear')}
              className={`px-3 py-1.5 rounded-lg transition-all focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none whitespace-nowrap ${
                scaleMode === 'linear'
                  ? 'bg-pump-green/20 text-pump-green border border-pump-green/50 shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
              aria-pressed={scaleMode === 'linear'}
            >
              Auto (Linear)
            </button>
            <button
              onClick={() => setScaleMode('log')}
              className={`px-3 py-1.5 rounded-lg transition-all focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none whitespace-nowrap ${
                scaleMode === 'log'
                  ? 'bg-solana-cyan/20 text-solana-cyan border border-solana-cyan/50 shadow-sm'
                  : 'text-neutral-300 hover:text-white'
              }`}
              aria-pressed={scaleMode === 'log'}
            >
              Log Scale
            </button>
          </div>
        </div>

        {/* Right: Token Counter & Refresh Button */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="rounded-xl border border-neutral-700 bg-[#0d0e15] px-3.5 py-1.5 text-xs text-neutral-300 font-bold whitespace-nowrap" aria-live="polite">
            <span className="text-white">{dayTokens.length}</span>
            <span className="text-neutral-400 font-normal"> / {validTokens.length} tokens</span>
          </div>

          <button
            onClick={fetchFreshAth}
            disabled={isRefreshing}
            className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none whitespace-nowrap ${
              isRefreshing
                ? 'bg-neutral-800 border-neutral-700 text-neutral-400 cursor-not-allowed'
                : 'bg-solana-cyan/15 border-solana-cyan/50 text-solana-cyan hover:bg-solana-cyan/25 active:scale-95'
            }`}
            aria-label="Refresh ATH"
            title="Fetch latest ATH market caps via Pump.fun Coins API"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-solana-cyan' : ''}`} aria-hidden="true" />
            <span>{isRefreshing ? 'Updating...' : 'Refresh ATH'}</span>
          </button>
        </div>
      </div>

      {/* Main Body: Desktop side-by-side (Chart Left, Filters Right), Mobile stacked */}
      <div className="flex flex-col lg:flex-row items-stretch gap-3 w-full lg:h-[calc(100vh-140px)] lg:min-h-[500px]">
        
        {/* LEFT: Chart Section (flex-1 h-full on desktop) */}
        <div
          ref={chartRef}
          className="relative flex-1 min-w-0 rounded-2xl border border-[#232630] bg-[#0f1118] p-3 sm:p-4 shadow-2xl overflow-hidden flex flex-col justify-between h-[360px] sm:h-[440px] lg:h-full"
          role="region"
          aria-label="ATH Market Cap vs Migration Timeline Chart"
        >
          {/* Loading overlay while refreshing or fetching historical day */}
          {(isRefreshing || isLoadingHistorical) && (
            <div className="absolute top-3 right-3 z-20 flex items-center gap-2 rounded-full bg-neutral-900/95 border border-solana-cyan/40 px-3.5 py-1 text-xs text-solana-cyan backdrop-blur-md animate-pulse">
              <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span className="text-[11px] font-bold">
                {isLoadingHistorical ? `Loading ${dateLabel}...` : 'Refreshing ATH via Coin API...'}
              </span>
            </div>
          )}

          {/* Empty state message when no tokens exist for this day */}
          {!isLoadingHistorical && !isRefreshing && dayTokens.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10 text-neutral-400 text-xs gap-1.5 px-4 text-center">
              <p className="font-bold text-neutral-300">No token migrations found for {dateLabel}</p>
              <p className="text-[11px] text-neutral-500 max-w-sm">
                Tokens are stored in the persistent database in real time as migrations happen.
              </p>
            </div>
          )}

          {/* SVG Chart Graphic: Responsive without horizontal scroll on smaller screens */}
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-full text-xs select-none"
              preserveAspectRatio="none"
              aria-label={`Scatter plot with ${dayTokens.length} tokens on ${dateLabel}`}
            >
              {/* Horizontal Gridlines & Y-Axis Labels (Strictly Round Numbers) */}
              {yTicks.map((val, idx) => {
                const y = getYCoord(val);
                return (
                  <g key={`y-${idx}`}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#1e2230"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-neutral-200 text-[11px] font-mono font-bold"
                    >
                      ${formatCompactNumber(val)}
                    </text>
                  </g>
                );
              })}

              {/* Vertical Gridlines & X-Axis Labels (00:00 UTC to 00:00 UTC+24) */}
              {xTicks.map((tick, idx) => {
                const x = getXCoord(tick.timestamp);
                return (
                  <g key={`x-${idx}`}>
                    <line
                      x1={x}
                      y1={padTop}
                      x2={x}
                      y2={height - padBottom}
                      stroke="#1a1d29"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text
                      x={x}
                      y={height - padBottom + 18}
                      textAnchor="middle"
                      className="fill-neutral-300 text-[10.5px] font-mono font-semibold"
                    >
                      {tick.label}
                    </text>
                  </g>
                );
              })}

              {/* Main Axis Baseline Lines */}
              <line
                x1={padLeft}
                y1={height - padBottom}
                x2={width - padRight}
                y2={height - padBottom}
                stroke="#2e344a"
                strokeWidth="2"
              />
              <line
                x1={padLeft}
                y1={padTop}
                x2={padLeft}
                y2={height - padBottom}
                stroke="#2e344a"
                strokeWidth="2"
              />

              {/* Data Points (Token Nodes) */}
              {dayTokens.map((t) => {
                const xTs = t.migrated_timestamp || t.migration_detected_at || Date.now();
                const yVal = t.ath_market_cap || t.usd_market_cap || (t.market_cap * 150) || 50000;
                const cx = getXCoord(xTs);
                const cy = getYCoord(yVal);
                const isHovered = hoveredToken?.mint === t.mint;
                const risk = t.clusterMetrics?.riskLevel || 'LOW';

                const strokeColor =
                  risk === 'CRITICAL' || risk === 'HIGH'
                    ? '#ef4444'
                    : risk === 'MEDIUM'
                    ? '#fbbf24'
                    : '#00FFA3';

                return (
                  <g
                    key={t.mint}
                    tabIndex={0}
                    role="button"
                    aria-label={`${t.symbol}: ATH $${formatCompactNumber(yVal)}, Risk ${risk}`}
                    className="cursor-pointer transition-all group/node focus:outline-none"
                    onClick={() => onInspectClusters(t)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onInspectClusters(t);
                      }
                    }}
                    onMouseEnter={(e) => handleNodeMouseEnter(t, e)}
                    onMouseLeave={handleNodeMouseLeave}
                  >
                    {/* Invisible larger hit area for effortless hovering & clicking */}
                    <circle cx={cx} cy={cy} r="8" fill="transparent" />

                    {/* Subtle connection line to X/Y axes on hover */}
                    {isHovered && (
                      <>
                        <line
                          x1={cx}
                          y1={cy}
                          x2={cx}
                          y2={height - padBottom}
                          stroke="#00F0FF"
                          strokeDasharray="2 2"
                          strokeWidth="1.2"
                          opacity="0.75"
                        />
                        <line
                          x1={padLeft}
                          y1={cy}
                          x2={cx}
                          y2={cy}
                          stroke="#00F0FF"
                          strokeDasharray="2 2"
                          strokeWidth="1.2"
                          opacity="0.75"
                        />
                      </>
                    )}

                    {/* Outer Glowing Halo when Hovered */}
                    {isHovered && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r="7"
                        fill={strokeColor}
                        opacity="0.4"
                      />
                    )}

                    {/* Small Token Dot (Sleek 2.5px non-hovered, 4px hovered) */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isHovered ? '4' : '2.5'}
                      fill={isHovered ? '#ffffff' : strokeColor}
                      stroke={isHovered ? strokeColor : 'none'}
                      strokeWidth={isHovered ? '2' : '0'}
                      className="transition-all duration-150 shadow-sm"
                    />
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Empty state if no tokens on selected UTC day */}
          {dayTokens.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0f1118]/85 backdrop-blur-sm pointer-events-none text-center font-mono p-4">
              <p className="text-sm font-bold text-white">No Migrated Tokens on {dateLabel}</p>
              <p className="text-xs text-neutral-400 mt-1 max-w-sm">
                Tokens migrate continuously on Solana and will be placed along their exact 00:00 UTC - 00:00 UTC+24 timestamp.
              </p>
            </div>
          )}

          {/* Floating Tooltip when hovering over a node */}
          {hoveredToken && tooltipPos && hoveredParams && (
            <div
              className="absolute z-50 pointer-events-auto w-fit max-w-[270px] rounded-xl border border-neutral-700/80 bg-[#12141e]/98 p-2.5 shadow-2xl backdrop-blur-md text-xs font-mono animate-in fade-in zoom-in-95 duration-150"
              style={getTooltipStyle()}
              onMouseEnter={handleCardMouseEnter}
              onMouseLeave={handleCardMouseLeave}
            >
              {/* Header: Image, Symbol, Name & ATH Market Cap */}
              <div className="flex items-center gap-2 border-b border-neutral-800 pb-1.5 mb-1.5">
                <div className={`relative h-8 w-8 rounded-lg p-0.5 bg-[#0b0c10] flex-shrink-0 ${
                  hoveredParams.isVerified ? 'border-2 border-[#fbbf24] shadow-[0_0_8px_rgba(251,191,36,0.4)]' : 'border border-neutral-700'
                }`}>
                  <img
                    src={resolveImageUrl(hoveredToken.image_uri, hoveredToken.mint)}
                    alt={hoveredToken.symbol}
                    onError={(e: any) => {
                      e.target.src = `https://api.dicebear.com/7.x/identicon/svg?seed=${hoveredToken.mint}`;
                    }}
                    className="h-full w-full rounded object-cover"
                  />
                  {hoveredParams.isVerified && (
                    <div className="absolute -bottom-1 -right-1 z-20 flex items-center justify-center filter drop-shadow">
                      <svg viewBox="0 0 24 24" className="h-3 w-3 overflow-visible">
                        <path d="M12 1.75l2.48 2.03 3.19-.44 1.34 2.92 3.03 1.07-.17 3.22 2.37 2.19-1.68 2.74.96 3.07-2.88 1.44-.7 3.14-3.21-.29-2.03 2.48-2.73-1.69-2.73 1.69-2.03-2.48-3.21.29-.7-3.14-2.88-1.44.96-3.07-1.68-2.74 2.37-2.19-.17-3.22 3.03-1.07 1.34-2.92 3.19.44L12 1.75z" fill="#FBBF24" />
                        <path d="M8.2 12.3l2.6 2.6 5.2-5.4" fill="none" stroke="#000000" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-extrabold text-white text-xs uppercase truncate">
                      {hoveredToken.symbol}
                    </span>
                    <span className="rounded bg-solana-cyan/20 border border-solana-cyan/40 px-1 py-0.2 text-[9.5px] text-solana-cyan font-bold flex-shrink-0">
                      ${formatCompactNumber(hoveredToken.ath_market_cap || hoveredToken.usd_market_cap)}
                    </span>
                  </div>
                  <div className="text-[9.5px] text-neutral-300 truncate">
                    {hoveredToken.name}
                  </div>
                </div>
              </div>

              {/* Socials & Action Links row */}
              <div className="flex items-center gap-1 flex-wrap pb-1.5 mb-1.5 border-b border-neutral-800/80">
                {hoveredToken.twitter && (
                  <a
                    href={hoveredToken.twitter}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-neutral-300 hover:text-white transition-all p-0.5"
                    title="Twitter / X"
                  >
                    <XIcon className="h-2.5 w-2.5" />
                  </a>
                )}
                {hoveredToken.telegram && (
                  <a
                    href={hoveredToken.telegram}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-sky-400 hover:text-white transition-all p-0.5"
                    title="Telegram"
                  >
                    <TelegramIcon className="h-2.5 w-2.5" />
                  </a>
                )}
                {hoveredToken.instagram && (
                  <a
                    href={hoveredToken.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-pink-400 hover:text-white transition-all p-0.5"
                    title="Instagram"
                  >
                    <InstagramIcon className="h-2.5 w-2.5" />
                  </a>
                )}
                {hoveredToken.tiktok && (
                  <a
                    href={hoveredToken.tiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-neutral-200 hover:text-white transition-all p-0.5"
                    title="TikTok"
                  >
                    <TikTokIcon className="h-2.5 w-2.5" />
                  </a>
                )}
                {hoveredToken.youtube && (
                  <a
                    href={hoveredToken.youtube}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-red-500 hover:text-white transition-all p-0.5"
                    title="YouTube"
                  >
                    <YouTubeIcon className="h-2.5 w-2.5" />
                  </a>
                )}
                {hoveredToken.website && (
                  <a
                    href={hoveredToken.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-4.5 w-4.5 items-center justify-center rounded border border-neutral-700 bg-neutral-800/80 text-emerald-400 hover:text-white transition-all p-0.5"
                    title="Website"
                  >
                    <Globe className="h-2.5 w-2.5" />
                  </a>
                )}
                <a
                  href={`https://pump.fun/coin/${hoveredToken.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-4.5 w-4.5 items-center justify-center rounded border border-pump-green/50 bg-pump-green/10 text-pump-green hover:bg-pump-green hover:text-black transition-all p-0.5"
                  title="Pump.fun"
                >
                  <Pill className="h-2.5 w-2.5 -rotate-45" />
                </a>
                <a
                  href={`https://trade.padre.gg/trade/solana/${hoveredToken.mint}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-4.5 w-4.5 items-center justify-center rounded border border-emerald-400/50 bg-emerald-950/40 text-emerald-400 hover:bg-emerald-400 hover:text-black transition-all p-0.5"
                  title="Trade on Terminal (Padre)"
                >
                  <TerminalPadreIcon className="h-2.5 w-2.5" />
                </a>

                {hoveredParams.isCashback && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 px-1 py-0.2 text-[8px] font-bold text-emerald-400">
                    <Coins className="h-2 w-2 text-emerald-400" />
                    CASHBACK
                  </span>
                )}
              </div>

              {/* 9 Token Card Parameters (Content-Fitting Compact Chips) */}
              <div className="flex flex-wrap items-center gap-1 mb-2 font-mono">
                {/* 1. Time to Migrate */}
                <div
                  className="inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border border-solana-cyan/30 text-solana-cyan text-[10px] font-bold"
                  title={`Time to Migrate: ${hoveredParams.bondDurationFormatted}`}
                >
                  <Clock className="h-2.5 w-2.5 text-solana-cyan flex-shrink-0" />
                  <span>{hoveredParams.bondDurationFormatted}</span>
                </div>

                {/* 2. Top 10 % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.top10Pct >= 40
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.top10Pct >= 25
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-emerald-500/40 text-emerald-400'
                  }`}
                  title={`Top 10 Supply: ${hoveredParams.top10Pct}%`}
                >
                  <Users className="h-2.5 w-2.5 flex-shrink-0 text-emerald-400" />
                  <span>{hoveredParams.top10Pct}%</span>
                </div>

                {/* 3. Dev Holding % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.devHoldingPct > 0
                      ? 'border-red-500/40 text-red-400'
                      : 'border-emerald-500/40 text-emerald-400'
                  }`}
                  title={`Dev Holding: ${hoveredParams.devHoldingPct}%`}
                >
                  <ChefHat className="h-2.5 w-2.5 flex-shrink-0 text-amber-400" />
                  <span>{hoveredParams.devHoldingPct}%</span>
                </div>

                {/* 4. Top 50 Sniper % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.top50SniperPct >= 10
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.top50SniperPct > 0
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-emerald-500/40 text-emerald-400'
                  }`}
                  title={`Top 50 Sniper: ${hoveredParams.top50SniperPct}%`}
                >
                  <Target className="h-2.5 w-2.5 flex-shrink-0 text-rose-400" />
                  <span>{hoveredParams.top50SniperPct}%</span>
                </div>

                {/* 5. Top 50 Bundler % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.top50BundlerPct >= 10
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.top50BundlerPct > 0
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-emerald-500/40 text-emerald-400'
                  }`}
                  title={`Top 50 Bundler: ${hoveredParams.top50BundlerPct}%`}
                >
                  <Layers className="h-2.5 w-2.5 flex-shrink-0 text-emerald-400" />
                  <span>{hoveredParams.top50BundlerPct}%</span>
                </div>

                {/* 6. Shared Wallet % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.sharedWalletPct >= 20
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.sharedWalletPct >= 10
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-purple-500/40 text-purple-300'
                  }`}
                  title={`Shared Wallet: ${hoveredParams.sharedWalletPct}%`}
                >
                  <Network className="h-2.5 w-2.5 flex-shrink-0 text-purple-400" />
                  <span>{hoveredParams.sharedWalletPct}%</span>
                </div>

                {/* 7. Same Time Window % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.sameTimeWindowPct >= 20
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.sameTimeWindowPct >= 10
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-blue-500/40 text-blue-300'
                  }`}
                  title={`Same Time Window: ${hoveredParams.sameTimeWindowPct}%`}
                >
                  <Hourglass className="h-2.5 w-2.5 flex-shrink-0 text-blue-400" />
                  <span>{hoveredParams.sameTimeWindowPct}%</span>
                </div>

                {/* 8. High Frequency Trader % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.hftPct >= 15
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.hftPct >= 5
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-cyan-500/40 text-cyan-300'
                  }`}
                  title={`HFT / Bots: ${hoveredParams.hftPct}%`}
                >
                  <Bot className="h-2.5 w-2.5 flex-shrink-0 text-cyan-300" />
                  <span>{hoveredParams.hftPct}%</span>
                </div>

                {/* 9. 0-Buy Insider Supply % */}
                <div
                  className={`inline-flex items-center gap-1 rounded-md bg-neutral-900/90 px-1.5 py-0.5 border text-[10px] font-bold ${
                    hoveredParams.insiderPct >= 20
                      ? 'border-red-500/40 text-red-400'
                      : hoveredParams.insiderPct >= 10
                      ? 'border-amber-500/40 text-amber-400'
                      : 'border-emerald-500/40 text-emerald-400'
                  }`}
                  title={`0-Buy Insider Supply: ${hoveredParams.insiderPct}%`}
                >
                  <Coins className="h-2.5 w-2.5 flex-shrink-0 text-cluster-alert" />
                  <span>{hoveredParams.insiderPct}%</span>
                </div>
              </div>

              {/* Click to inspect action */}
              <button
                onClick={() => onInspectClusters(hoveredToken)}
                className="w-full rounded-lg bg-pump-green/20 hover:bg-pump-green/30 border border-pump-green text-pump-green py-1 text-center font-bold text-[10.5px] transition-all focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none shadow-sm"
              >
                Inspect Clusters →
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: Filters Sidebar (Scrollable on Desktop, stacked below on smaller screens) */}
        <div className="w-full lg:w-80 xl:w-96 flex-shrink-0 rounded-2xl border border-[#232630] bg-[#12141c] p-3 sm:p-4 shadow-lg flex flex-col lg:max-h-full">
          
          {/* Filter Header */}
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5 mb-3 flex-shrink-0">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-pump-green" aria-hidden="true" />
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">
                Parameter Filters
              </h3>
              <span className="rounded bg-neutral-800 px-1.5 py-0.5 text-[10px] text-neutral-300 font-mono">
                {dayTokens.length} / {validTokens.length}
              </span>
            </div>

            {isFilterActive && (
              <button
                onClick={() => {
                  setSelectedMcapThreshold(null);
                  setFilters(DEFAULT_FILTERS);
                }}
                className="flex items-center gap-1 text-[11px] text-neutral-300 hover:text-white transition-colors focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none px-1.5 py-0.5 rounded"
                aria-label="Reset all range filters to default"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Scrollable Filters List on Desktop, Responsive grid on smaller screens */}
          <div className="flex-1 lg:overflow-y-auto pr-0 lg:pr-1.5 space-y-2.5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-2.5 md:gap-3 lg:gap-0">
            
            {/* 0. MCAP THRESHOLD MAX REDUCER PANEL */}
            <div className="col-span-1 md:col-span-2 lg:col-span-1 rounded-xl border border-pump-green/40 bg-[#0e141a]/95 p-2.5 sm:p-3 space-y-2 shadow-md font-mono">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-pump-green" aria-hidden="true" />
                  <span className="text-xs font-extrabold text-white tracking-tight uppercase">
                    MCAP Threshold Filter
                  </span>
                </div>
                {selectedMcapThreshold && (
                  <button
                    type="button"
                    onClick={() => handleSelectMcapThreshold(null)}
                    className="flex items-center gap-1 text-[10.5px] font-bold text-neutral-400 hover:text-white transition-colors px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800"
                    title="Clear MCAP threshold filter"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              <p className="text-[10.5px] text-neutral-400 leading-snug">
                Select target MCAP to tighten parameter maximums. Maximums are locked above the ceiling of tokens ≥ threshold so none are removed.
              </p>

              {/* MCAP Selector Preset Buttons */}
              <div className="grid grid-cols-6 gap-1 pt-0.5">
                {MCAP_THRESHOLDS.map((p) => {
                  const isSelected = selectedMcapThreshold === p.value;
                  return (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => handleSelectMcapThreshold(p.value)}
                      className={`rounded-lg py-1.5 text-[10.5px] font-bold transition-all text-center focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none ${
                        isSelected
                          ? 'bg-pump-green text-black shadow-md font-extrabold ring-1 ring-pump-green'
                          : 'bg-neutral-900/90 border border-neutral-800 text-neutral-300 hover:text-white hover:bg-neutral-800'
                      }`}
                      aria-pressed={isSelected}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Active Status Banner */}
              {selectedMcapThreshold && (
                <div className="rounded-lg bg-pump-green/10 border border-pump-green/30 px-2.5 py-1.5 flex items-center justify-between text-[10.5px]">
                  <span className="text-pump-green font-bold flex items-center gap-1">
                    <span>✓</span>
                    <span>
                      {tokensAboveThreshold.length} {tokensAboveThreshold.length === 1 ? 'token' : 'tokens'} ≥ ${formatCompactNumber(selectedMcapThreshold)}
                    </span>
                  </span>
                  <span className="text-neutral-300 font-semibold">100% Protected</span>
                </div>
              )}
            </div>

            {/* 1. time to migrate [minimum 0 secs][maximum] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-solana-cyan">
                <label htmlFor="filter-time-migrate-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Clock className="h-3.5 w-3.5 text-solana-cyan flex-shrink-0" aria-hidden="true" />
                  <span>time to migrate</span>
                </label>
                <span className="text-[11px] text-neutral-200 font-mono">
                  {filters.timeToMigrateMinSec}s - {filters.timeToMigrateMaxSec >= 7200 ? '∞' : `${filters.timeToMigrateMaxSec}s`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-time-migrate-min"
                  type="number"
                  min="0"
                  max={filters.timeToMigrateMaxSec}
                  value={filters.timeToMigrateMinSec}
                  aria-label="Minimum time to migrate in seconds"
                  onChange={(e) => updateRange('timeToMigrateMinSec', Math.max(0, Math.min(filters.timeToMigrateMaxSec, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white placeholder-neutral-500 font-mono focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none"
                  placeholder="Min 0s"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-time-migrate-max"
                  type="number"
                  min={filters.timeToMigrateMinSec}
                  max="86400"
                  value={filters.timeToMigrateMaxSec}
                  aria-label="Maximum time to migrate in seconds"
                  onChange={(e) => updateRange('timeToMigrateMaxSec', Math.max(filters.timeToMigrateMinSec, Number(e.target.value)))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white placeholder-neutral-500 font-mono focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none"
                  placeholder="Max (s)"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={7200}
                step={30}
                minVal={filters.timeToMigrateMinSec}
                maxVal={filters.timeToMigrateMaxSec}
                accentHex="#00C2FF"
                ariaLabelPrefix="Time to migrate"
                onChange={(min, max) => setFilters((prev) => ({ ...prev, timeToMigrateMinSec: min, timeToMigrateMaxSec: max }))}
              />
            </div>

            {/* 2. TOP 10 [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                <label htmlFor="filter-top10-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Users className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" aria-hidden="true" />
                  <span>TOP 10</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.top10MinPct}% - {safeMaxBounds.top10MaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.top10MinPct}% - {filters.top10MaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-top10-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.top10MinPct : filters.top10MaxPct}
                  value={filters.top10MinPct}
                  aria-label="Minimum Top 10 percentage"
                  onChange={(e) => updateRange('top10MinPct', Math.max(0, Math.min(filters.top10MaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-top10-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.top10MaxPct : filters.top10MinPct}
                  max="100"
                  value={filters.top10MaxPct}
                  aria-label="Maximum Top 10 percentage"
                  onChange={(e) => updateRange('top10MaxPct', Math.max(filters.top10MinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.top10MinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.top10MaxPct : undefined}
                minVal={filters.top10MinPct}
                maxVal={filters.top10MaxPct}
                accentHex="#34D399"
                ariaLabelPrefix="TOP 10"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  top10MinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.top10MinPct) : min,
                  top10MaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.top10MaxPct) : max
                }))}
              />
            </div>

            {/* 3. Dev Holding [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                <label htmlFor="filter-dev-min" className="flex items-center gap-1.5 cursor-pointer">
                  <ChefHat className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" aria-hidden="true" />
                  <span>Dev Holding</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.devHoldingMinPct}% - {safeMaxBounds.devHoldingMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.devHoldingMinPct}% - {filters.devHoldingMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-dev-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.devHoldingMinPct : filters.devHoldingMaxPct}
                  value={filters.devHoldingMinPct}
                  aria-label="Minimum Dev Holding percentage"
                  onChange={(e) => updateRange('devHoldingMinPct', Math.max(0, Math.min(filters.devHoldingMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-dev-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.devHoldingMaxPct : filters.devHoldingMinPct}
                  max="100"
                  value={filters.devHoldingMaxPct}
                  aria-label="Maximum Dev Holding percentage"
                  onChange={(e) => updateRange('devHoldingMaxPct', Math.max(filters.devHoldingMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.devHoldingMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.devHoldingMaxPct : undefined}
                minVal={filters.devHoldingMinPct}
                maxVal={filters.devHoldingMaxPct}
                accentHex="#FBBF24"
                ariaLabelPrefix="Dev Holding"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  devHoldingMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.devHoldingMinPct) : min,
                  devHoldingMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.devHoldingMaxPct) : max
                }))}
              />
            </div>

            {/* 4. Sniper Holding [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-rose-400">
                <label htmlFor="filter-sniper-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Target className="h-3.5 w-3.5 text-rose-400 flex-shrink-0" aria-hidden="true" />
                  <span>Sniper Holding</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.sniperMinPct}% - {safeMaxBounds.sniperMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.sniperMinPct}% - {filters.sniperMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-sniper-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.sniperMinPct : filters.sniperMaxPct}
                  value={filters.sniperMinPct}
                  aria-label="Minimum Sniper Holding percentage"
                  onChange={(e) => updateRange('sniperMinPct', Math.max(0, Math.min(filters.sniperMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-sniper-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.sniperMaxPct : filters.sniperMinPct}
                  max="100"
                  value={filters.sniperMaxPct}
                  aria-label="Maximum Sniper Holding percentage"
                  onChange={(e) => updateRange('sniperMaxPct', Math.max(filters.sniperMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.sniperMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.sniperMaxPct : undefined}
                minVal={filters.sniperMinPct}
                maxVal={filters.sniperMaxPct}
                accentHex="#FB7185"
                ariaLabelPrefix="Sniper Holding"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  sniperMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.sniperMinPct) : min,
                  sniperMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.sniperMaxPct) : max
                }))}
              />
            </div>

            {/* 5. Time based Funding [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-blue-400">
                <label htmlFor="filter-timefunding-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Hourglass className="h-3.5 w-3.5 text-blue-400 flex-shrink-0" aria-hidden="true" />
                  <span>Time based Funding</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.timeBasedFundingMinPct}% - {safeMaxBounds.timeBasedFundingMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.timeBasedFundingMinPct}% - {filters.timeBasedFundingMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-timefunding-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.timeBasedFundingMinPct : filters.timeBasedFundingMaxPct}
                  value={filters.timeBasedFundingMinPct}
                  aria-label="Minimum Time based funding percentage"
                  onChange={(e) => updateRange('timeBasedFundingMinPct', Math.max(0, Math.min(filters.timeBasedFundingMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-timefunding-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.timeBasedFundingMaxPct : filters.timeBasedFundingMinPct}
                  max="100"
                  value={filters.timeBasedFundingMaxPct}
                  aria-label="Maximum Time based funding percentage"
                  onChange={(e) => updateRange('timeBasedFundingMaxPct', Math.max(filters.timeBasedFundingMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.timeBasedFundingMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.timeBasedFundingMaxPct : undefined}
                minVal={filters.timeBasedFundingMinPct}
                maxVal={filters.timeBasedFundingMaxPct}
                accentHex="#60A5FA"
                ariaLabelPrefix="Time based Funding"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  timeBasedFundingMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.timeBasedFundingMinPct) : min,
                  timeBasedFundingMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.timeBasedFundingMaxPct) : max
                }))}
              />
            </div>

            {/* 6. Shared Wallet Funded by [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-purple-300">
                <label htmlFor="filter-sharedwallet-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Network className="h-3.5 w-3.5 text-purple-400 flex-shrink-0" aria-hidden="true" />
                  <span>Shared Wallet Funded by</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.sharedWalletMinPct}% - {safeMaxBounds.sharedWalletMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.sharedWalletMinPct}% - {filters.sharedWalletMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-sharedwallet-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.sharedWalletMinPct : filters.sharedWalletMaxPct}
                  value={filters.sharedWalletMinPct}
                  aria-label="Minimum Shared Wallet percentage"
                  onChange={(e) => updateRange('sharedWalletMinPct', Math.max(0, Math.min(filters.sharedWalletMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-sharedwallet-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.sharedWalletMaxPct : filters.sharedWalletMinPct}
                  max="100"
                  value={filters.sharedWalletMaxPct}
                  aria-label="Maximum Shared Wallet percentage"
                  onChange={(e) => updateRange('sharedWalletMaxPct', Math.max(filters.sharedWalletMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-purple-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.sharedWalletMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.sharedWalletMaxPct : undefined}
                minVal={filters.sharedWalletMinPct}
                maxVal={filters.sharedWalletMaxPct}
                accentHex="#C084FC"
                ariaLabelPrefix="Shared Wallet Funded by"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  sharedWalletMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.sharedWalletMinPct) : min,
                  sharedWalletMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.sharedWalletMaxPct) : max
                }))}
              />
            </div>

            {/* 7. Bundler [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                <label htmlFor="filter-bundler-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Layers className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" aria-hidden="true" />
                  <span>Bundler</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.bundlerMinPct}% - {safeMaxBounds.bundlerMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.bundlerMinPct}% - {filters.bundlerMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-bundler-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.bundlerMinPct : filters.bundlerMaxPct}
                  value={filters.bundlerMinPct}
                  aria-label="Minimum Bundler percentage"
                  onChange={(e) => updateRange('bundlerMinPct', Math.max(0, Math.min(filters.bundlerMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-bundler-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.bundlerMaxPct : filters.bundlerMinPct}
                  max="100"
                  value={filters.bundlerMaxPct}
                  aria-label="Maximum Bundler percentage"
                  onChange={(e) => updateRange('bundlerMaxPct', Math.max(filters.bundlerMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.bundlerMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.bundlerMaxPct : undefined}
                minVal={filters.bundlerMinPct}
                maxVal={filters.bundlerMaxPct}
                accentHex="#34D399"
                ariaLabelPrefix="Bundler"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  bundlerMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.bundlerMinPct) : min,
                  bundlerMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.bundlerMaxPct) : max
                }))}
              />
            </div>

            {/* 8. bots [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
                <label htmlFor="filter-bots-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Bot className="h-3.5 w-3.5 text-cyan-300 flex-shrink-0" aria-hidden="true" />
                  <span>bots</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.botsMinPct}% - {safeMaxBounds.botsMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.botsMinPct}% - {filters.botsMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-bots-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.botsMinPct : filters.botsMaxPct}
                  value={filters.botsMinPct}
                  aria-label="Minimum Bots percentage"
                  onChange={(e) => updateRange('botsMinPct', Math.max(0, Math.min(filters.botsMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-bots-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.botsMaxPct : filters.botsMinPct}
                  max="100"
                  value={filters.botsMaxPct}
                  aria-label="Maximum Bots percentage"
                  onChange={(e) => updateRange('botsMaxPct', Math.max(filters.botsMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.botsMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.botsMaxPct : undefined}
                minVal={filters.botsMinPct}
                maxVal={filters.botsMaxPct}
                accentHex="#67E8F9"
                ariaLabelPrefix="bots"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  botsMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.botsMinPct) : min,
                  botsMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.botsMaxPct) : max
                }))}
              />
            </div>

            {/* 9. insider [minimum %][maximum %] */}
            <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-cluster-alert">
                <label htmlFor="filter-insider-min" className="flex items-center gap-1.5 cursor-pointer">
                  <Coins className="h-3.5 w-3.5 text-cluster-alert flex-shrink-0" aria-hidden="true" />
                  <span>insider</span>
                </label>
                <div className="flex items-center gap-1.5">
                  {selectedMcapThreshold && (
                    <span className="text-[9.5px] px-1.5 py-0.2 rounded bg-pump-green/10 text-pump-green border border-pump-green/30 font-bold" title={`Safe limits for tokens ≥ $${formatCompactNumber(selectedMcapThreshold)}`}>
                      Safe: {safeMinBounds.insiderMinPct}% - {safeMaxBounds.insiderMaxPct}%
                    </span>
                  )}
                  <span className="text-[11px] text-neutral-200 font-mono">
                    {filters.insiderMinPct}% - {filters.insiderMaxPct}%
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="filter-insider-min"
                  type="number"
                  min="0"
                  max={selectedMcapThreshold ? safeMinBounds.insiderMinPct : filters.insiderMaxPct}
                  value={filters.insiderMinPct}
                  aria-label="Minimum Insider percentage"
                  onChange={(e) => updateRange('insiderMinPct', Math.max(0, Math.min(filters.insiderMaxPct, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-cluster-alert focus-visible:outline-none"
                  placeholder="Min %"
                />
                <span className="text-neutral-400 text-xs" aria-hidden="true">to</span>
                <input
                  id="filter-insider-max"
                  type="number"
                  min={selectedMcapThreshold ? safeMaxBounds.insiderMaxPct : filters.insiderMinPct}
                  max="100"
                  value={filters.insiderMaxPct}
                  aria-label="Maximum Insider percentage"
                  onChange={(e) => updateRange('insiderMaxPct', Math.max(filters.insiderMinPct, Math.min(100, Number(e.target.value))))}
                  className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1.5 text-xs text-white font-mono focus-visible:ring-2 focus-visible:ring-cluster-alert focus-visible:outline-none"
                  placeholder="Max %"
                />
              </div>
              <DualRangeSlider
                min={0}
                max={100}
                step={1}
                maxLimitForMin={selectedMcapThreshold ? safeMinBounds.insiderMinPct : undefined}
                minLimitForMax={selectedMcapThreshold ? safeMaxBounds.insiderMaxPct : undefined}
                minVal={filters.insiderMinPct}
                maxVal={filters.insiderMaxPct}
                accentHex="#FF3B30"
                ariaLabelPrefix="insider"
                onChange={(min, max) => setFilters((prev) => ({
                  ...prev,
                  insiderMinPct: selectedMcapThreshold ? Math.min(min, safeMinBounds.insiderMinPct) : min,
                  insiderMaxPct: selectedMcapThreshold ? Math.max(max, safeMaxBounds.insiderMaxPct) : max
                }))}
              />
            </div>

            {/* 10. SOCIALS & WEBSITE CHECKBOX FILTERS */}
            <div className="col-span-1 md:col-span-2 lg:col-span-1 rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-pump-green">
                <div className="flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-pump-green flex-shrink-0" aria-hidden="true" />
                  <span>Socials &amp; Website</span>
                </div>
                <span className="text-[10px] text-neutral-400 font-mono">
                  {[filters.hasTwitter, filters.hasTelegram, filters.hasWebsite, filters.hasInstagram, filters.hasTiktok, filters.hasYoutube].filter(Boolean).length} active
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-2 gap-1.5 pt-0.5">
                
                {/* Twitter / X Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasTwitter ? 'border-neutral-500 bg-neutral-800/90 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasTwitter}
                    onChange={() => toggleCheckbox('hasTwitter')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-pump-green text-pump-green focus-visible:ring-2 focus-visible:ring-pump-green cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <XIcon className="h-3 w-3 flex-shrink-0 text-white" />
                    <span className="truncate">Twitter / X</span>
                  </div>
                </label>

                {/* Telegram Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasTelegram ? 'border-sky-500/70 bg-sky-950/40 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasTelegram}
                    onChange={() => toggleCheckbox('hasTelegram')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-sky-400 text-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <TelegramIcon className="h-3 w-3 flex-shrink-0 text-sky-400" />
                    <span className="truncate">Telegram</span>
                  </div>
                </label>

                {/* Website Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasWebsite ? 'border-solana-cyan/70 bg-solana-cyan/15 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasWebsite}
                    onChange={() => toggleCheckbox('hasWebsite')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-solana-cyan text-solana-cyan focus-visible:ring-2 focus-visible:ring-solana-cyan cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <Globe className="h-3 w-3 flex-shrink-0 text-solana-cyan" />
                    <span className="truncate">Website</span>
                  </div>
                </label>

                {/* Instagram Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasInstagram ? 'border-pink-500/70 bg-pink-950/40 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasInstagram}
                    onChange={() => toggleCheckbox('hasInstagram')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-pink-400 text-pink-400 focus-visible:ring-2 focus-visible:ring-pink-400 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <InstagramIcon className="h-3 w-3 flex-shrink-0 text-pink-400" />
                    <span className="truncate">Instagram</span>
                  </div>
                </label>

                {/* TikTok Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasTiktok ? 'border-neutral-400 bg-neutral-800/90 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasTiktok}
                    onChange={() => toggleCheckbox('hasTiktok')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-white text-white focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <TikTokIcon className="h-3 w-3 flex-shrink-0 text-white" />
                    <span className="truncate">TikTok</span>
                  </div>
                </label>

                {/* YouTube Checkbox */}
                <label className={`flex items-center gap-2 rounded-lg border p-2 text-xs font-mono cursor-pointer transition-all ${filters.hasYoutube ? 'border-red-500/70 bg-red-950/40 text-white font-bold' : 'border-neutral-800 bg-neutral-900/60 text-neutral-300 hover:border-neutral-700 hover:text-white'}`}>
                  <input
                    type="checkbox"
                    checked={filters.hasYoutube}
                    onChange={() => toggleCheckbox('hasYoutube')}
                    className="h-3.5 w-3.5 rounded border-neutral-700 bg-neutral-900 accent-red-500 text-red-500 focus-visible:ring-2 focus-visible:ring-red-500 cursor-pointer"
                  />
                  <div className="flex items-center gap-1.5 truncate">
                    <YouTubeIcon className="h-3 w-3 flex-shrink-0 text-red-500" />
                    <span className="truncate">YouTube</span>
                  </div>
                </label>

              </div>
            </div>

            {/* 11. QUICK PRESETS */}
            <div className="col-span-1 md:col-span-2 lg:col-span-1 rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 sm:p-3 flex flex-col justify-between space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-neutral-300">
                <div className="flex items-center gap-1.5">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-pump-green flex-shrink-0" aria-hidden="true" />
                  <span>Quick Presets</span>
                </div>
                <span className="text-[10px] text-neutral-400">1-Click</span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, devHoldingMinPct: 0, devHoldingMaxPct: 0 }))}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/90 hover:bg-neutral-800 px-2 py-1.5 text-[10.5px] font-bold text-neutral-200 hover:text-white transition-all text-center focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none"
                >
                  Dev 0%
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, sniperMinPct: 0, sniperMaxPct: 0 }))}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/90 hover:bg-neutral-800 px-2 py-1.5 text-[10.5px] font-bold text-rose-300 hover:text-rose-200 transition-all text-center focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:outline-none"
                >
                  Sniper 0%
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, top10MinPct: 0, top10MaxPct: 30 }))}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/90 hover:bg-neutral-800 px-2 py-1.5 text-[10.5px] font-bold text-neutral-200 hover:text-white transition-all text-center focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none"
                >
                  Top 10 ≤ 30%
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, hasTwitter: true, hasWebsite: true }))}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/90 hover:bg-neutral-800 px-2 py-1.5 text-[10.5px] font-bold text-solana-cyan hover:text-white transition-all text-center focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none"
                >
                  Socials + Web
                </button>
                <button
                  type="button"
                  onClick={() => setFilters((prev) => ({ ...prev, bundlerMinPct: 0, bundlerMaxPct: 5 }))}
                  className="rounded-lg border border-neutral-800 bg-neutral-900/90 hover:bg-neutral-800 px-2 py-1.5 text-[10.5px] font-bold text-neutral-200 hover:text-white transition-all text-center focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none"
                >
                  Low Bundler
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMcapThreshold(null);
                    setFilters(DEFAULT_FILTERS);
                  }}
                  className="rounded-lg border border-pump-green/30 bg-pump-green/10 hover:bg-pump-green/20 px-2 py-1.5 text-[10.5px] font-bold text-pump-green transition-all text-center focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none flex items-center justify-center gap-1"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset All</span>
                </button>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
};
