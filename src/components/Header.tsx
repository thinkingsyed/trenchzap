import React, { useState } from 'react';
import { Zap, LogOut, Copy, Check, UserCheck } from 'lucide-react';
import { truncateAddress } from '../utils/formatters';

interface HeaderProps {
  isConnected: boolean;
  isLiveWs: boolean;
  walletAddress?: string | null;
  isAuthenticated?: boolean;
  onLogout?: () => void;
  activeTab?: 'migrations' | 'ath_chart';
  onSelectTab?: (tab: 'migrations' | 'ath_chart') => void;
  tokensCount?: number;
}

export const Header: React.FC<HeaderProps> = ({
  isConnected,
  isLiveWs,
  walletAddress,
  isAuthenticated,
  onLogout,
  activeTab = 'migrations',
  onSelectTab,
  tokensCount = 0
}) => {
  const [copied, setCopied] = useState(false);

  const copyWallet = () => {
    if (!walletAddress) return;
    navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-trench-border bg-trench-bg/95 backdrop-blur-md px-3 py-2.5 sm:px-6">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        
        {/* Left: Brand & App Name + Navigation Tabs */}
        <div className="flex items-center gap-3 sm:gap-6 min-w-0 flex-wrap">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative flex h-9 w-9 sm:h-10 sm:w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-solana-purple via-pump-green to-solana-cyan p-[1.5px] shadow-neon-green">
              <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-trench-bg">
                <Zap className="h-4 w-4 sm:h-5 sm:w-5 text-pump-green animate-glow-pulse" fill="#00FFA3" />
              </div>
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold tracking-wider text-white font-mono flex items-center gap-1 truncate">
                TRENCH<span className="text-pump-green">ZAP</span>
              </h1>
            </div>
          </div>

          {/* Navigation Tabs: Migrations & ATH Chart */}
          {onSelectTab && (
            <div role="tablist" aria-label="View selection" className="flex items-center bg-[#13151f] p-1 rounded-xl border border-neutral-800 font-mono text-xs">
              <button
                role="tab"
                id="tab-migrations"
                aria-selected={activeTab === 'migrations'}
                aria-controls="panel-migrations"
                onClick={() => onSelectTab('migrations')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none ${
                  activeTab === 'migrations'
                    ? 'bg-pump-green/20 text-pump-green border border-pump-green/40 shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Migrated Tokens</span>
                {tokensCount > 0 && (
                  <span className="ml-1 rounded bg-neutral-800 px-1.5 py-0.2 text-[10px] text-neutral-200 font-mono" aria-label={`${tokensCount} tokens available`}>
                    {tokensCount}
                  </span>
                )}
              </button>

              <button
                role="tab"
                id="tab-ath-chart"
                aria-selected={activeTab === 'ath_chart'}
                aria-controls="panel-ath-chart"
                onClick={() => onSelectTab('ath_chart')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-all focus-visible:ring-2 focus-visible:ring-solana-cyan focus-visible:outline-none ${
                  activeTab === 'ath_chart'
                    ? 'bg-solana-cyan/20 text-solana-cyan border border-solana-cyan/40 shadow-sm'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                  <line x1="2" y1="20" x2="22" y2="20" />
                </svg>
                <span>ATH Analytics</span>
              </button>
            </div>
          )}
        </div>



        {/* Live Network & Stream Indicators */}
        <div className="flex items-center flex-wrap gap-2 sm:gap-3 flex-shrink-0">
          
          {/* Connection Status Pill */}
          <div className="flex items-center gap-1.5 rounded-full border border-trench-border bg-trench-panel px-2.5 py-1 text-[11px] sm:text-xs" aria-live="polite">
            <div className="relative flex h-2 w-2 items-center justify-center overflow-hidden" aria-hidden="true">
              <span
                className={`absolute inline-flex h-full w-full rounded-full opacity-75 animate-ping ${
                  isConnected ? 'bg-pump-green' : 'bg-pump-red'
                }`}
              />
              <span
                className={`relative inline-flex h-1.5 w-1.5 rounded-full ${
                  isConnected ? 'bg-pump-green' : 'bg-pump-red'
                }`}
              />
            </div>
            <span className="font-mono font-semibold text-trench-text whitespace-nowrap">
              {isConnected ? 'LIVE FEED' : 'CONNECTING...'}
            </span>
            <span className="text-[9px] sm:text-[10px] text-trench-muted border-l border-trench-border pl-1.5 hidden xs:inline whitespace-nowrap">
              {isLiveWs ? 'PumpPortal WS' : 'Real-Time SSE'}
            </span>
          </div>

          {/* Authenticated Solana Wallet Profile */}
          {isAuthenticated && walletAddress && (
            <div className="flex items-center gap-1.5 rounded-xl border border-solana-purple/40 bg-solana-purple/10 px-2 sm:px-2.5 py-1 text-xs font-mono text-neutral-200">
              <div className="flex items-center gap-1 text-solana-cyan" title="Authenticated Solana Wallet">
                <UserCheck className="h-3.5 w-3.5 text-pump-green" aria-hidden="true" />
                <span className="font-bold text-white text-[11px]">
                  {truncateAddress(walletAddress, 4, 4)}
                </span>
              </div>

              {/* Copy Address Button */}
              <button
                onClick={copyWallet}
                className="hover:text-white p-1 rounded focus-visible:ring-2 focus-visible:ring-pump-green focus-visible:outline-none text-neutral-300"
                aria-label="Copy full wallet address"
                title="Copy full wallet address"
              >
                {copied ? (
                  <Check className="h-3 w-3 text-pump-green" aria-hidden="true" />
                ) : (
                  <Copy className="h-3 w-3 text-neutral-400 hover:text-white" aria-hidden="true" />
                )}
              </button>

              {/* Sign Out Button */}
              {onLogout && (
                <button
                  onClick={onLogout}
                  className="hover:text-red-400 p-1 rounded border-l border-neutral-700 pl-1 text-neutral-400 focus-visible:ring-2 focus-visible:ring-red-400 focus-visible:outline-none"
                  aria-label="Sign out of Solana session"
                  title="Sign out of Solana session"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}
        </div>

      </div>
    </header>
  );
};

