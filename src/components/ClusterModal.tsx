import React, { useState } from 'react';
import {
  X,
  Users,
  Clock,
  Copy,
  Check,
  Zap,
  Layers,
  Sparkles
} from 'lucide-react';
import { TokenRecord } from '../types/token';
import { formatCompactNumber, formatCustomDateTime, formatBondDuration, truncateAddress, resolveImageUrl } from '../utils/formatters';

interface ClusterModalProps {
  token: TokenRecord | null;
  onClose: () => void;
}

export const ClusterModal: React.FC<ClusterModalProps> = ({ token, onClose }) => {
  const [activeTab, setActiveTab] = useState<'WALLETS' | 'TIME' | 'FEE_PAYER' | 'SAME_AMOUNT' | 'ALL_HOLDERS'>('WALLETS');
  const [copiedAddr, setCopiedAddr] = useState<string | null>(null);

  if (!token) return null;

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedAddr(text);
    setTimeout(() => setCopiedAddr(null), 2000);
  };

  const walletClusters = token.walletClusters || [];
  const timeClusters = token.timeClusters || [];
  const feePayerClusters = token.feePayerClusters || [];
  const sameAmountClusters = token.sameAmountClusters || [];
  const topHolders = token.topHolders || [];
  const metrics = token.clusterMetrics;
  const bondTimeInfo = formatBondDuration(token.bond_time_ms || Math.max(1000, (token.migrated_timestamp || Date.now()) - (token.created_timestamp || Date.now())));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative flex flex-col max-h-[90vh] w-full max-w-5xl rounded-2xl border border-trench-border bg-trench-bg shadow-2xl overflow-hidden font-mono"
        onClick={(e) => e.stopPropagation()}
      >
        
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-trench-border bg-trench-panel px-4 py-3 sm:px-6 shrink-0">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 overflow-hidden rounded-xl border border-trench-border">
              <img
                src={resolveImageUrl(token.image_uri, token.mint)}
                alt={token.name}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = `https://api.dicebear.com/7.x/identicon/svg?seed=${token.mint}`;
                }}
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                  {token.name} (${token.symbol})
                </h2>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                    metrics?.riskLevel === 'CRITICAL'
                      ? 'bg-cluster-alert/20 text-cluster-alert border-cluster-alert/50'
                      : metrics?.riskLevel === 'HIGH'
                      ? 'bg-cluster-warning/20 text-cluster-warning border-cluster-warning/50'
                      : 'bg-pump-green/20 text-pump-green border-pump-green/50'
                  }`}
                >
                  {metrics?.riskLevel || 'ANALYZING'} CLUSTERS
                </span>
              </div>
              <p className="text-[11px] text-trench-muted">
                Contract: <span className="text-trench-text">{truncateAddress(token.mint, 6, 6)}</span>
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-trench-border bg-trench-bg text-trench-muted hover:text-white hover:border-pump-red transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Timing Information Bar */}
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-trench-border bg-[#0e0f14] px-4 py-2 sm:px-6 text-[11px] font-mono text-neutral-300 shrink-0">
          <div className="flex items-center gap-1.5" title="Created at timestamp">
            <span className="text-neutral-500 font-bold uppercase text-[10px]">Created:</span>
            <span className="text-neutral-200">{formatCustomDateTime(token.created_timestamp)}</span>
          </div>
          <div className="flex items-center gap-1.5" title="Migrated at timestamp">
            <span className="text-pump-green font-bold uppercase text-[10px]">Migrated:</span>
            <span className="text-white font-semibold">{formatCustomDateTime(token.migrated_timestamp)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-solana-cyan font-bold" title="Total Bonding Curve Time">
            <Clock className="h-3 w-3 text-solana-cyan" />
            <span className="text-neutral-400 font-normal">Bond Time:</span>
            <span>{bondTimeInfo.readable}</span>
          </div>
        </div>

        {/* Metrics Overview Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2 border-b border-trench-border bg-trench-panel/50 p-3 sm:px-6 text-xs shrink-0">
          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">WALLET CLUSTERS</span>
            <span className="text-xs sm:text-sm font-bold text-cluster-wallet">
              {walletClusters.length} ({metrics?.totalClusteredPercentage || 0}%)
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">FEE PAYER CLUSTERS</span>
            <span className="text-xs sm:text-sm font-bold text-solana-cyan">
              {feePayerClusters.length} ({metrics?.sameFeePayerPercentage || 0}%)
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">SAME AMOUNT</span>
            <span className="text-xs sm:text-sm font-bold text-amber-400">
              {sameAmountClusters.length} ({metrics?.sameAmountPercentage || 0}%)
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">FRESH WALLETS (&lt;24h)</span>
            <span className="text-xs sm:text-sm font-bold text-orange-400">
              {metrics?.freshWalletCount || 0} ({metrics?.freshSupplyPercentage || 0}%)
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">TIME CLUSTERS</span>
            <span className="text-xs sm:text-sm font-bold text-cluster-time">
              {timeClusters.length} ({metrics?.sameTimeWindowPercentage || 0}%)
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">BUNDLERS &amp; SNIPERS</span>
            <span className="text-xs sm:text-sm font-bold text-cluster-alert">
              {metrics?.bundlerCount || 0}B / {metrics?.sniperCount || 0}S
            </span>
          </div>

          <div className="rounded-lg bg-trench-bg p-2 border border-trench-border">
            <span className="text-[10px] text-trench-muted block">0-BUY INSIDERS</span>
            <span className="text-xs sm:text-sm font-bold text-cluster-alert">
              {metrics?.insiderCount ?? token.insiderAuditSummary?.flaggedInsidersCount ?? 0} ({metrics?.insiderPercentage ?? token.insiderAuditSummary?.insiderSupplyPercentage ?? 0}%)
            </span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-trench-border bg-trench-panel px-4 sm:px-6 text-xs overflow-x-auto shrink-0 min-h-[44px]">
          <button
            onClick={() => setActiveTab('WALLETS')}
            className={`flex items-center gap-1.5 border-b-2 px-3 sm:px-4 py-3 font-bold whitespace-nowrap transition-all ${
              activeTab === 'WALLETS'
                ? 'border-solana-purple text-solana-cyan'
                : 'border-transparent text-trench-muted hover:text-white'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>Funder Clusters ({walletClusters.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('FEE_PAYER')}
            className={`flex items-center gap-1.5 border-b-2 px-3 sm:px-4 py-3 font-bold whitespace-nowrap transition-all ${
              activeTab === 'FEE_PAYER'
                ? 'border-solana-cyan text-solana-cyan'
                : 'border-transparent text-trench-muted hover:text-white'
            }`}
          >
            <Zap className="h-4 w-4 text-solana-cyan" />
            <span>Fee Payer &amp; Bundles ({feePayerClusters.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('SAME_AMOUNT')}
            className={`flex items-center gap-1.5 border-b-2 px-3 sm:px-4 py-3 font-bold whitespace-nowrap transition-all ${
              activeTab === 'SAME_AMOUNT'
                ? 'border-amber-400 text-amber-400'
                : 'border-transparent text-trench-muted hover:text-white'
            }`}
          >
            <Layers className="h-4 w-4 text-amber-400" />
            <span>Identical Balance ({sameAmountClusters.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('TIME')}
            className={`flex items-center gap-1.5 border-b-2 px-3 sm:px-4 py-3 font-bold whitespace-nowrap transition-all ${
              activeTab === 'TIME'
                ? 'border-cluster-time text-cluster-time'
                : 'border-transparent text-trench-muted hover:text-white'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>Time Clusters ({timeClusters.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('ALL_HOLDERS')}
            className={`flex items-center gap-1.5 border-b-2 px-3 sm:px-4 py-3 font-bold whitespace-nowrap transition-all ${
              activeTab === 'ALL_HOLDERS'
                ? 'border-pump-green text-pump-green'
                : 'border-transparent text-trench-muted hover:text-white'
            }`}
          >
            <span>Top Holders Ledger ({topHolders.length})</span>
          </button>
        </div>

        {/* Modal Body / Tab Contents */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          
          {/* TAB 1: WALLET CLUSTERS (Same Funder) */}
          {activeTab === 'WALLETS' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-solana-purple/10 border border-solana-purple/30 p-3 text-xs text-trench-text leading-relaxed">
                💡 <span className="font-bold text-solana-cyan">Shared Funder Rule:</span> Identifies 2 or more wallets funded by the exact same private parent funder. Centralized Exchange (CEX) hot wallets are excluded to prevent false positives, but tracked in Time Clusters.
              </div>

              {walletClusters.length === 0 ? (
                <div className="text-center py-10 text-trench-muted text-sm">
                  ✅ No non-CEX shared parent funders found across top holders.
                </div>
              ) : (
                walletClusters.map((cluster, idx) => (
                  <div
                    key={cluster.id}
                    className="rounded-xl border border-trench-border bg-trench-panel p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-trench-border/60 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-solana-purple/30 px-2 py-0.5 text-xs font-bold text-solana-cyan">
                            Cluster #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {cluster.walletCount} Linked Wallets
                          </span>
                          <span className="text-xs text-pump-green font-bold">
                            ({cluster.totalPercentage}% of Total Supply)
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-trench-muted flex items-center gap-1.5">
                          <span>Funder:</span>
                          <span className="text-solana-cyan font-bold">
                            {cluster.funderName || truncateAddress(cluster.funder, 6, 6)}
                          </span>
                          {cluster.funderType && (
                            <span className="rounded bg-trench-bg px-1.5 py-0.2 text-[9px] text-trench-muted border border-trench-border">
                              {cluster.funderType}
                            </span>
                          )}
                          <button
                            onClick={() => copyText(cluster.funder)}
                            className="hover:text-white"
                            title="Copy funder address"
                          >
                            {copiedAddr === cluster.funder ? (
                              <Check className="h-3 w-3 text-pump-green" />
                            ) : (
                              <Copy className="h-3 w-3 text-trench-muted" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="text-right text-xs">
                        <div className="text-trench-muted text-[10px]">TOTAL HELD</div>
                        <div className="font-extrabold text-pump-green">
                          {formatCompactNumber(cluster.totalAmount)} tokens
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {cluster.wallets.map((w, wIdx) => (
                        <div
                          key={wIdx}
                          className="flex items-center justify-between rounded-lg bg-trench-bg p-2 text-xs border border-trench-border/40"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-trench-muted text-[10px] w-4">{wIdx + 1}.</span>
                            <span className="text-trench-text">{truncateAddress(w.address, 6, 6)}</span>
                            <button
                              onClick={() => copyText(w.address)}
                              className="hover:text-white"
                            >
                              {copiedAddr === w.address ? (
                                <Check className="h-3 w-3 text-pump-green" />
                              ) : (
                                <Copy className="h-3 w-3 text-trench-muted" />
                              )}
                            </button>
                            {w.isSniper && (
                              <span className="rounded bg-pump-red/20 px-1 py-0.2 text-[9px] text-pump-red border border-pump-red/40 font-bold">
                                SNIPER
                              </span>
                            )}
                            {w.isBundler && (
                              <span className="rounded bg-cluster-warning/20 px-1 py-0.2 text-[9px] text-cluster-warning border border-cluster-warning/40 font-bold">
                                BUNDLER
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-white">{w.percentage}%</span>
                            <span className="text-trench-muted text-[10px] block">
                              {formatCompactNumber(w.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: FEE PAYER & MULTI-BUY BUNDLES */}
          {activeTab === 'FEE_PAYER' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-solana-cyan/10 border border-solana-cyan/30 p-3 text-xs text-trench-text leading-relaxed">
                ⚡ <span className="font-bold text-solana-cyan">Fee Payer &amp; Atomic Bundle Engine:</span> Analyzes on-chain Solana RPC transactions for the top holders. Exposes master wallets that paid the transaction gas/priority fees for multiple sub-wallets, as well as atomic multi-buy bundles executed in a single transaction.
              </div>

              {feePayerClusters.length === 0 ? (
                <div className="text-center py-10 text-trench-muted text-sm">
                  ✅ No shared transaction fee payers found across the top holders.
                </div>
              ) : (
                feePayerClusters.map((cluster, idx) => (
                  <div
                    key={cluster.id}
                    className="rounded-xl border border-trench-border bg-trench-panel p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-trench-border/60 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-solana-cyan/20 px-2 py-0.5 text-xs font-bold text-solana-cyan">
                            Fee Payer Cluster #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {cluster.walletCount} Linked Wallets
                          </span>
                          <span className="text-xs text-pump-green font-bold">
                            ({cluster.totalPercentage}% Combined Supply)
                          </span>
                          {cluster.isMultiBuyBundle && (
                            <span className="rounded bg-cluster-alert/20 px-1.5 py-0.5 text-[9px] font-extrabold text-cluster-alert border border-cluster-alert/50 animate-pulse">
                              🚨 ATOMIC MULTI-BUY BUNDLE
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-[11px] text-trench-muted flex items-center gap-1.5">
                          <span>Master Gas Payer:</span>
                          <span className="text-solana-cyan font-bold">
                            {truncateAddress(cluster.feePayer, 8, 8)}
                          </span>
                          <button
                            onClick={() => copyText(cluster.feePayer)}
                            className="hover:text-white"
                            title="Copy fee payer address"
                          >
                            {copiedAddr === cluster.feePayer ? (
                              <Check className="h-3 w-3 text-pump-green" />
                            ) : (
                              <Copy className="h-3 w-3 text-trench-muted" />
                            )}
                          </button>
                          <span className="text-[10px] text-neutral-400 ml-2">
                            Total Priority Fees: <span className="text-white font-bold">{cluster.totalFeesPaidSol} SOL</span>
                          </span>
                        </div>
                      </div>

                      <div className="text-right text-xs">
                        <div className="text-trench-muted text-[10px]">COMBINED HOLDINGS</div>
                        <div className="font-extrabold text-solana-cyan">
                          {formatCompactNumber(cluster.totalAmount)} tokens
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {cluster.wallets.map((w, wIdx) => (
                        <div
                          key={wIdx}
                          className="flex items-center justify-between rounded-lg bg-trench-bg p-2 text-xs border border-trench-border/40"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-trench-muted text-[10px] w-4">{wIdx + 1}.</span>
                            <span className="text-trench-text font-semibold">{truncateAddress(w.address, 6, 6)}</span>
                            <button
                              onClick={() => copyText(w.address)}
                              className="hover:text-white"
                            >
                              {copiedAddr === w.address ? (
                                <Check className="h-3 w-3 text-pump-green" />
                              ) : (
                                <Copy className="h-3 w-3 text-trench-muted" />
                              )}
                            </button>
                            {w.tx && (
                              <span className="text-[10px] text-neutral-400">
                                Priority Fee: <span className="text-amber-400 font-bold">{w.feeSol && w.feeSol > 0.000005 ? `${(w.feeSol - 0.000005).toFixed(6)} SOL` : '0 SOL'}</span>
                              </span>
                            )}
                            {w.isSniper && (
                              <span className="rounded bg-pump-red/20 px-1 py-0.2 text-[9px] text-pump-red border border-pump-red/40 font-bold">
                                SNIPER
                              </span>
                            )}
                            {w.isBundler && (
                              <span className="rounded bg-cluster-warning/20 px-1 py-0.2 text-[9px] text-cluster-warning border border-cluster-warning/40 font-bold">
                                BUNDLER
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-white">{w.percentage}%</span>
                            <span className="text-trench-muted text-[10px] block">
                              {formatCompactNumber(w.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: SAME AMOUNT / IDENTICAL BALANCE CLUSTERS */}
          {activeTab === 'SAME_AMOUNT' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-trench-text leading-relaxed">
                🎯 <span className="font-bold text-amber-400">Identical Supply Grouping:</span> Detects wallets holding the exact same balance of tokens. Bundlers and automated deployment scripts often split purchases into identical token allotments across fresh sub-wallets.
              </div>

              {sameAmountClusters.length === 0 ? (
                <div className="text-center py-10 text-trench-muted text-sm">
                  ✅ No identical balance distributions detected across top holders.
                </div>
              ) : (
                sameAmountClusters.map((cluster, idx) => (
                  <div
                    key={cluster.id}
                    className="rounded-xl border border-trench-border bg-trench-panel p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-trench-border/60 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-400">
                            Same Balance Group #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {cluster.walletCount} Wallets with {cluster.percentagePerWallet}% each
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-trench-muted">
                          Amount per wallet: <span className="text-white font-bold">{formatCompactNumber(cluster.amount)} tokens</span>
                        </div>
                      </div>

                      <div className="text-right text-xs">
                        <div className="text-trench-muted text-[10px]">COMBINED SUPPLY</div>
                        <div className="font-extrabold text-amber-400">
                          {cluster.totalPercentage}%
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {cluster.wallets.map((w, wIdx) => (
                        <div
                          key={wIdx}
                          className="flex items-center justify-between rounded-lg bg-trench-bg p-2 text-xs border border-trench-border/40"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-trench-muted text-[10px] w-4">{wIdx + 1}.</span>
                            <span className="text-trench-text font-bold">{truncateAddress(w.address, 6, 6)}</span>
                            <button
                              onClick={() => copyText(w.address)}
                              className="hover:text-white"
                            >
                              {copiedAddr === w.address ? (
                                <Check className="h-3 w-3 text-pump-green" />
                              ) : (
                                <Copy className="h-3 w-3 text-trench-muted" />
                              )}
                            </button>
                            {w.feePayer && (
                              <span className="text-[10px] text-neutral-400">
                                Fee Payer: <span className="text-solana-cyan">{truncateAddress(w.feePayer, 4, 4)}</span>
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-white">{w.percentage}%</span>
                            <span className="text-trench-muted text-[10px] block">
                              {formatCompactNumber(w.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 4: TIME CLUSTERS (Funded within 120s window) */}
          {activeTab === 'TIME' && (
            <div className="space-y-4">
              <div className="rounded-lg bg-solana-cyan/10 border border-solana-cyan/30 p-3 text-xs text-trench-text leading-relaxed">
                💡 <span className="font-bold text-solana-cyan">Time Cluster Rule:</span> Detects 2 or more wallets whose initial SOL funding timestamps occurred within a 120-second (2 minute) window (including CEX hot wallet withdrawals). Synchronized funding indicates automated bots and coordinated entry.
              </div>

              {timeClusters.length === 0 ? (
                <div className="text-center py-10 text-trench-muted text-sm">
                  ✅ No synchronized funding timestamp clusters detected.
                </div>
              ) : (
                timeClusters.map((cluster, idx) => (
                  <div
                    key={cluster.id}
                    className="rounded-xl border border-trench-border bg-trench-panel p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-trench-border/60 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-solana-cyan/20 px-2 py-0.5 text-xs font-bold text-solana-cyan">
                            Time Window #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-white">
                            {cluster.walletCount} Wallets Funded Synchronously
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-trench-muted">
                          Window: <span className="text-white font-semibold">{cluster.startFormatted}</span> → <span className="text-white font-semibold">{cluster.endFormatted}</span>
                        </div>
                      </div>

                      <div className="text-right text-xs">
                        <div className="text-trench-muted text-[10px]">TOTAL SUPPLY</div>
                        <div className="font-extrabold text-solana-cyan">
                          {cluster.totalPercentage}%
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {cluster.wallets.map((w, wIdx) => (
                        <div
                          key={wIdx}
                          className="flex items-center justify-between rounded-lg bg-trench-bg p-2 text-xs border border-trench-border/40"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-trench-text font-bold">
                                {truncateAddress(w.address, 6, 6)}
                              </span>
                              <span className="text-trench-muted text-[10px]">
                                Funded at: {w.formattedTime}
                              </span>
                            </div>
                            <div className="text-[10px] text-trench-muted mt-0.5">
                              Funder: {truncateAddress(w.funder, 4, 4)}
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="font-bold text-white">{w.percentage}%</span>
                            <span className="text-trench-muted text-[10px] block">
                              {formatCompactNumber(w.amount)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: ALL TOP HOLDERS LEDGER */}
          {activeTab === 'ALL_HOLDERS' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-trench-border bg-trench-panel text-trench-muted text-[10px] uppercase">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Holder Address</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-right">% Supply</th>
                    <th className="py-2.5 px-3 text-center">Buys / Sells</th>
                    <th className="py-2.5 px-3">Wallet Freshness</th>
                    <th className="py-2.5 px-3">Fee Payer (Gas)</th>
                    <th className="py-2.5 px-3 text-right">Priority Fee</th>
                    <th className="py-2.5 px-3">Audit Status</th>
                    <th className="py-2.5 px-3">Tags</th>
                    <th className="py-2.5 px-3">Initial Funding</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-trench-border/40">
                  {topHolders.map((h, idx) => (
                    <tr key={idx} className={`hover:bg-trench-panel/60 transition-colors ${h.isInsider ? 'bg-cluster-alert/5' : ''}`}>
                      <td className="py-2 px-3 text-trench-muted text-[11px] font-bold">#{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-trench-text">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{truncateAddress(h.address, 6, 6)}</span>
                          <button onClick={() => copyText(h.address)} className="hover:text-white">
                            {copiedAddr === h.address ? (
                              <Check className="h-3 w-3 text-pump-green" />
                            ) : (
                              <Copy className="h-3 w-3 text-trench-muted" />
                            )}
                          </button>
                          {(h.isPool || h.address === '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1' || h.address === token.pool_address) && (
                            <span className="text-[10px] text-solana-cyan font-normal">
                              ({h.poolLabel || 'Raydium Authority'})
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-white">
                        {formatCompactNumber(h.amount)}
                      </td>
                      <td className="py-2 px-3 text-right text-solana-cyan font-bold">{h.percentage}%</td>
                      <td className="py-2 px-3 text-center text-xs">
                        <span className="font-bold text-pump-green">{h.buysCount ?? 0}</span>
                        <span className="text-trench-muted mx-1">/</span>
                        <span className="font-bold text-pump-red">{h.sellsCount ?? 0}</span>
                      </td>

                      {/* Wallet Freshness Badge */}
                      <td className="py-2 px-3 text-[11px]">
                        {h.walletAgeCategory === 'ULTRA_FRESH' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-pump-red/20 px-1.5 py-0.5 text-[9px] font-bold text-pump-red border border-pump-red/50 whitespace-nowrap">
                            🚨 &lt;1h ({Math.round((h.walletAgeSeconds || 0) / 60)}m)
                          </span>
                        ) : h.walletAgeCategory === 'FRESH' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-400 border border-amber-500/50 whitespace-nowrap">
                            ⚠️ &lt;24h ({((h.walletAgeSeconds || 0) / 3600).toFixed(1)}h)
                          </span>
                        ) : h.walletAgeCategory === 'MATURE' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-400 border border-emerald-500/30 whitespace-nowrap">
                            🛡️ {((h.walletAgeSeconds || 0) / 86400).toFixed(0)}d old
                          </span>
                        ) : (
                          <span className="text-trench-muted text-[10px]">—</span>
                        )}
                      </td>

                      <td className="py-2 px-3 text-[11px]">
                        {(() => {
                          const payer = h.feePayer || (h.fundingSource && h.fundingSource.funder) || h.address;
                          return payer ? (
                            <div className="flex items-center gap-1">
                              <span className="text-solana-cyan font-semibold">{truncateAddress(payer, 4, 4)}</span>
                              <button onClick={() => copyText(payer)} className="hover:text-white" title="Copy fee payer">
                                {copiedAddr === payer ? <Check className="h-2.5 w-2.5 text-pump-green" /> : <Copy className="h-2.5 w-2.5 text-trench-muted" />}
                              </button>
                              {h.isMultiBuyBundle && (
                                <span className="rounded bg-cluster-alert/20 px-1 py-0.1 text-[8px] font-bold text-cluster-alert">
                                  BUNDLE
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-trench-muted">—</span>
                          );
                        })()}
                      </td>
                      <td className="py-2 px-3 text-right text-[11px] font-mono">
                        {(() => {
                          const priorityFee = h.priorityFeeSol ?? (h.feeSol && h.feeSol > 0.000005 ? h.feeSol - 0.000005 : 0);
                          if (priorityFee > 0) {
                            return (
                              <span className="text-amber-400 font-bold" title={`${(priorityFee * 1e9).toFixed(0)} lamports priority tip paid on Solana`}>
                                {priorityFee >= 0.000001 ? priorityFee.toFixed(6) : priorityFee.toFixed(8)}{' '}
                                <span className="text-[9px] text-neutral-400">SOL</span>
                              </span>
                            );
                          }
                          if (h.isPool || h.address === '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1') {
                            return <span className="text-neutral-500 text-[10px]">—</span>;
                          }
                          if (h.buysCount === 0 && !h.initialTx) {
                            return <span className="text-neutral-500 text-[10px]" title="No buy transaction on bonding curve (transferred or minted)">— (0 Buys)</span>;
                          }
                          return (
                            <span className="text-neutral-500 text-[10px]" title="Base transaction fee only (no priority tip)">
                              0 SOL
                            </span>
                          );
                        })()}
                      </td>
                      <td className="py-2 px-3">
                        {h.isPool || h.address === '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1' || h.address === token.pool_address ? (
                          <span className="inline-flex items-center gap-1 rounded bg-solana-cyan/20 px-2 py-0.5 text-[9px] font-extrabold text-solana-cyan border border-solana-cyan/40 whitespace-nowrap">
                            🌊 AMM Pool Vault
                          </span>
                        ) : h.isInsider ? (
                          <span className="inline-flex items-center gap-1 rounded bg-cluster-alert/20 px-2 py-0.5 text-[9px] font-extrabold text-cluster-alert border border-cluster-alert/40 whitespace-nowrap">
                            ⚠️ INSIDER (0 Buys)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded bg-pump-green/20 px-2 py-0.5 text-[9px] font-bold text-pump-green border border-pump-green/40 whitespace-nowrap">
                            ✅ Legit Buyer
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1">
                          {(h.isPool || h.address === '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1' || h.address === token.pool_address) && (
                            <span className="rounded bg-solana-cyan/20 px-1.5 py-0.5 text-[9px] text-solana-cyan font-extrabold border border-solana-cyan/50 whitespace-nowrap">
                              LIQUIDITY POOL
                            </span>
                          )}
                          {h.isDev && (
                            <span className="rounded bg-solana-purple/30 px-1.5 py-0.5 text-[9px] text-solana-cyan font-bold border border-solana-purple/50">
                              DEV
                            </span>
                          )}
                          {h.isSniper && (
                            <span className="rounded bg-pump-red/20 px-1.5 py-0.5 text-[9px] text-pump-red font-bold border border-pump-red/40">
                              SNIPER
                            </span>
                          )}
                          {h.isBundler && (
                            <span className="rounded bg-cluster-warning/20 px-1.5 py-0.5 text-[9px] text-cluster-warning font-bold border border-cluster-warning/40">
                              BUNDLER
                            </span>
                          )}
                          {!h.isPool && h.address !== '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1' && h.address !== token.pool_address && !h.isDev && !h.isSniper && !h.isBundler && (
                            <span className="text-[10px] text-trench-muted">—</span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-trench-muted text-[11px]">
                        {h.fundingSource ? (
                          <div>
                            <span className="text-solana-cyan font-semibold block">
                              {h.fundingSource.amount ? `${h.fundingSource.amount} SOL from ` : ''}
                              {h.fundingSource.funderName || truncateAddress(h.fundingSource.funder, 4, 4)}
                            </span>
                            <span className="text-[10px] text-trench-muted">
                              {formatCustomDateTime(h.fundingSource.timestamp)}
                            </span>
                          </div>
                        ) : (
                          <span className="text-trench-muted">Direct / Organic</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>

              </table>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between border-t border-trench-border bg-trench-panel px-4 py-3 sm:px-6 text-xs">
          <span className="text-trench-muted text-[11px]">
            ⚡ Real-time Pump.fun Cluster &amp; Fee Provenance Analyzer (Solana Mainnet RPC)
          </span>
          <button
            onClick={onClose}
            className="rounded-lg bg-trench-border px-4 py-1.5 font-bold text-white hover:bg-trench-borderHighlight transition-all"
          >
            Close
          </button>
        </div>

      </div>
    </div>
  );
};
