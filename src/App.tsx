import React, { useState, useMemo, useCallback, useRef } from 'react';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { Header } from './components/Header';
import { FilterBar } from './components/FilterBar';
import { TokenCard } from './components/TokenCard';
import { AthChartTab } from './components/AthChartTab';
import { ClusterModal } from './components/ClusterModal';
import { WalletGateModal } from './components/WalletGateModal';
import { useTokenStream } from './hooks/useTokenStream';
import { useWalletAuth } from './hooks/useWalletAuth';
import { FilterState, TokenRecord } from './types/token';
import { Radio } from 'lucide-react';

export function App() {
  const {
    isAuthenticated,
    walletAddress,
    sessionToken,
    isLoading: isAuthLoading,
    isCheckingAuth,
    authError,
    step: authStep,
    signInWithSolana,
    logout,
    clearError
  } = useWalletAuth();

  const {
    tokens,
    isConnected,
    isLiveWs
  } = useTokenStream(sessionToken, isAuthenticated);

  const [activeTab, setActiveTab] = useState<'migrations' | 'ath_chart'>('migrations');
  const [selectedTokenMint, setSelectedTokenMint] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedTokenForModal = useMemo(() => {
    if (!selectedTokenMint) return null;
    return tokens.find((t) => t.mint === selectedTokenMint) || null;
  }, [selectedTokenMint, tokens]);

  const handleInspectClusters = useCallback((t: TokenRecord) => {
    setSelectedTokenMint(t.mint);
  }, []);

  const [filters, setFilters] = useState<FilterState>({
    searchQuery: '',
    sortBy: 'NEWEST',
    
    timeToMigrateMinSec: 0,
    timeToMigrateMaxSec: 7200,
    marketCapMin: 0,
    marketCapMax: 10000000,
    top10MinPct: 0,
    top10MaxPct: 100,
    devHoldingMinPct: 0,
    devHoldingMaxPct: 100,
    sniperMinPct: 0,
    sniperMaxPct: 100,
    bundlerMinPct: 0,
    bundlerMaxPct: 100,
    sharedWalletMinPct: 0,
    sharedWalletMaxPct: 100,
    sameTimeWindowMinPct: 0,
    sameTimeWindowMaxPct: 100,
    hftMinPct: 0,
    hftMaxPct: 100,
    insiderMinPct: 0,
    insiderMaxPct: 100,

    verifiedOnly: false,
    cashbackOnly: false,
    hasTwitter: false,
    hasTelegram: false,
    hasInstagram: false,
    hasTiktok: false,
    hasYoutube: false,
    hasWebsite: false,
  });

  // Base ready tokens: Filter out Mayhem in any state, USDC mint, AND gate until 60s metadata + holder data are complete
  const readyTokens = useMemo(() => {
    return tokens.filter((t) => {
      // 0. Exclude USDC contract
      if (t.mint === 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v') return false;

      // 1. Filter out tokens that are Mayhem in any state
      if (t.mayhem_state && Boolean(t.mayhem_state.state)) return false;
      if ((t as any).is_mayhem || (t as any).mayhem) return false;

      // 2. Gate: Do NOT show token card until both metadata and holder data are fully loaded (t=+60s complete)
      const isMetadataReady = Boolean(t.name && t.symbol && t.symbol !== 'PUMP' && t.stage !== 'migrated' && t.stage !== 'fetching_metadata' && t.stage !== 'fetching_data');
      const isHoldersReady = t.stage === 'complete' && Boolean(t.topHolders && t.topHolders.length > 0) && Boolean(t.clusterMetrics);

      return isMetadataReady && isHoldersReady;
    });
  }, [tokens]);

  // Apply filters and sorting for Migrations view
  const filteredTokens = useMemo(() => {
    return readyTokens
      .filter((t) => {
        // 1. Search Query
        if (filters.searchQuery.trim()) {
          const q = filters.searchQuery.toLowerCase().trim();
          const matchName = t.name?.toLowerCase().includes(q);
          const matchSymbol = t.symbol?.toLowerCase().includes(q);
          const matchMint = t.mint?.toLowerCase().includes(q);
          if (!matchName && !matchSymbol && !matchMint) return false;
        }

        // 2. Verified Only
        if (filters.verifiedOnly && !t.verified) return false;

        // 3. Cashback Only
        if (filters.cashbackOnly && !t.is_cashback_enabled) return false;

        // 4. Social Links Toggles
        if (filters.hasTwitter && !t.twitter) return false;
        if (filters.hasTelegram && !t.telegram) return false;
        if (filters.hasInstagram && !t.instagram) return false;
        if (filters.hasTiktok && !t.tiktok) return false;
        if (filters.hasYoutube && !t.youtube) return false;
        if (filters.hasWebsite && !t.website) return false;

        // 5. Time to Migrate (sec)
        const timeMigSec = (t.bond_time_ms && t.bond_time_ms > 0
          ? t.bond_time_ms
          : Math.max(1000, (t.migrated_timestamp || Date.now()) - (t.created_timestamp || Date.now()))) / 1000;
        if (timeMigSec < filters.timeToMigrateMinSec) return false;
        if (filters.timeToMigrateMaxSec < 7200 && timeMigSec > filters.timeToMigrateMaxSec) return false;

        // 6. Market Cap USD
        const mc = t.usd_market_cap || 0;
        if (mc < filters.marketCapMin) return false;
        if (filters.marketCapMax < 10000000 && mc > filters.marketCapMax) return false;

        // 7. Top 10 Supply %
        const top10Pct = t.clusterMetrics?.top10Percentage ??
          (t.topHolders ? t.topHolders.slice(0, 10).reduce((sum, h) => sum + h.percentage, 0) : 0);
        if (top10Pct < filters.top10MinPct || top10Pct > filters.top10MaxPct) return false;

        // 8. Dev Holding %
        const devPct = t.clusterMetrics?.devHoldingPercentage ??
          (t.topHolders?.find(h => h.isDev)?.percentage ?? 0);
        if (devPct < filters.devHoldingMinPct || devPct > filters.devHoldingMaxPct) return false;

        // 9. Top 50 Sniper %
        const sniperPct = t.clusterMetrics?.top50SniperPercentage ??
          (t.topHolders ? t.topHolders.filter(h => h.isSniper).reduce((s, h) => s + h.percentage, 0) : 0);
        if (sniperPct < filters.sniperMinPct || sniperPct > filters.sniperMaxPct) return false;

        // 10. Top 50 Bundler %
        const bundlerPct = t.clusterMetrics?.top50BundlerPercentage ??
          (t.topHolders ? t.topHolders.filter(h => h.isBundler).reduce((s, h) => s + h.percentage, 0) : 0);
        if (bundlerPct < filters.bundlerMinPct || bundlerPct > filters.bundlerMaxPct) return false;

        // 11. Shared Wallet Funded %
        const sharedWalletPct = t.clusterMetrics?.sharedWalletPercentage ??
          (t.walletClusters && t.walletClusters.length > 0
            ? t.walletClusters.reduce((sum, c) => sum + c.totalPercentage, 0)
            : 0);
        if (sharedWalletPct < filters.sharedWalletMinPct || sharedWalletPct > filters.sharedWalletMaxPct) return false;

        // 12. Same Time Window %
        const sameTimePct = t.clusterMetrics?.sameTimeWindowPercentage ??
          (t.timeClusters && t.timeClusters.length > 0
            ? t.timeClusters.reduce((sum, c) => sum + c.totalPercentage, 0)
            : 0);
        if (sameTimePct < filters.sameTimeWindowMinPct || sameTimePct > filters.sameTimeWindowMaxPct) return false;

        // 13. High Frequency Trader / Bots %
        const hftPct = t.clusterMetrics?.hftPercentage ?? 0;
        if (hftPct < filters.hftMinPct || hftPct > filters.hftMaxPct) return false;

        // 14. 0-Buy Insider Supply %
        const insiderPct = t.clusterMetrics?.insiderPercentage ??
          t.insiderAuditSummary?.insiderSupplyPercentage ??
          (t.topHolders ? t.topHolders.filter(h => h.isInsider).reduce((sum, h) => sum + h.percentage, 0) : 0);
        if (insiderPct < filters.insiderMinPct || insiderPct > filters.insiderMaxPct) return false;

        return true;
      })
      .sort((a, b) => {
        const timeA = a.migrated_timestamp || a.migration_detected_at || 0;
        const timeB = b.migrated_timestamp || b.migration_detected_at || 0;
        if (filters.sortBy === 'OLDEST') {
          return timeA - timeB;
        }
        // Default NEWEST
        return timeB - timeA;
      });
  }, [readyTokens, filters]);

  // Window-based virtual scrolling for the token cards list
  const rowVirtualizer = useWindowVirtualizer({
    count: filteredTokens.length,
    estimateSize: () => 180,
    overscan: 6,
    scrollMargin: listRef.current?.offsetTop ?? 0,
  });

  const virtualItems = rowVirtualizer.getVirtualItems();

  return (
    <div className="min-h-screen bg-trench-bg text-trench-text font-sans antialiased selection:bg-pump-green selection:text-black">
      
      {/* App Header with Tab Switcher */}
      <Header
        isConnected={isConnected}
        isLiveWs={isLiveWs}
        walletAddress={walletAddress}
        isAuthenticated={isAuthenticated}
        onLogout={logout}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        tokensCount={readyTokens.length}
      />

      {/* Main Container */}
      <main className={`mx-auto ${activeTab === 'ath_chart' ? 'max-w-[1750px] px-3 sm:px-5 py-3 space-y-3' : 'max-w-7xl px-4 py-6 sm:px-6 space-y-6'}`}>

        {/* Tab 1: Live Migrations List */}
        {activeTab === 'migrations' && (
          <div role="tabpanel" id="panel-migrations" aria-labelledby="tab-migrations" className="space-y-6">
            {/* Search & Filter Bar */}
            <FilterBar
              filters={filters}
              onFilterChange={setFilters}
              totalFiltered={filteredTokens.length}
              totalRaw={readyTokens.length}
            />

            {/* Token Cards Grid or Live Radar Stream Empty State */}
            {filteredTokens.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-trench-border bg-trench-panel/40 p-12 text-center font-mono">
                <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-trench-card border border-trench-border shadow-neon-green">
                  <span className="absolute inline-flex h-full w-full rounded-2xl opacity-40 animate-ping bg-pump-green" />
                  <Radio className="h-8 w-8 text-pump-green animate-pulse" />
                </div>
                <h3 className="text-base font-bold text-white">
                  {tokens.length === 0 ? 'Radar Active: Listening for Live Migrations...' : 'No Migrations Matching Filter'}
                </h3>
                <p className="mt-1 text-xs text-trench-muted">
                  {tokens.length === 0
                    ? 'Monitoring PumpPortal WebSocket stream for fresh Solana bonding curve graduations.'
                    : 'Try broadening your filter thresholds or search criteria.'}
                </p>
              </div>
            ) : (
              <div
                ref={listRef}
                className="relative w-full"
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                }}
              >
                {virtualItems.map((virtualRow) => {
                  const token = filteredTokens[virtualRow.index];
                  if (!token) return null;
                  return (
                    <div
                      key={token.mint}
                      data-index={virtualRow.index}
                      ref={rowVirtualizer.measureElement}
                      className="absolute top-0 left-0 w-full pb-4 sm:pb-5"
                      style={{
                        transform: `translateY(${virtualRow.start - rowVirtualizer.options.scrollMargin}px)`,
                      }}
                    >
                      <TokenCard
                        token={token}
                        onInspectClusters={handleInspectClusters}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: ATH Analytics Chart Tab */}
        {activeTab === 'ath_chart' && (
          <div role="tabpanel" id="panel-ath-chart" aria-labelledby="tab-ath-chart">
            <AthChartTab
              tokens={readyTokens}
              sessionToken={sessionToken}
              onInspectClusters={handleInspectClusters}
            />
          </div>
        )}

      </main>

      {/* Solana Wallet Sign-In Gate (Blocks UI until authenticated) */}
      {!isAuthenticated && !isCheckingAuth && (
        <WalletGateModal
          onSignIn={signInWithSolana}
          isLoading={isAuthLoading}
          step={authStep}
          error={authError}
          onClearError={clearError}
        />
      )}

      {/* Deep-Dive Inspection Modal */}
      {selectedTokenForModal && (
        <ClusterModal
          token={selectedTokenForModal}
          onClose={() => setSelectedTokenMint(null)}
        />
      )}

    </div>
  );
}

export default App;

