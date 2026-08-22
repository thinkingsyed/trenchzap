import React, { useState, useRef, useEffect } from 'react';
import {
  Filter,
  Search,
  X,
  ArrowUpDown,
  RotateCcw,
  Clock,
  DollarSign,
  Users,
  ChefHat,
  Target,
  Layers,
  Network,
  Hourglass,
  Bot,
  Coins,
  Globe
} from 'lucide-react';
import { FilterState } from '../types/token';
import { formatCompactNumber } from '../utils/formatters';
import { DualRangeSlider } from './DualRangeSlider';

interface FilterBarProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  totalFiltered: number;
  totalRaw: number;
}

// Brand SVG Icons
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

const VerifiedBadgeIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <path
      d="M12 1.75l2.48 2.03 3.19-.44 1.34 2.92 3.03 1.07-.17 3.22 2.37 2.19-1.68 2.74.96 3.07-2.88 1.44-.7 3.14-3.21-.29-2.03 2.48-2.73-1.69-2.73 1.69-2.03-2.48-3.21.29-.7-3.14-2.88-1.44.96-3.07-1.68-2.74 2.37-2.19-.17-3.22 3.03-1.07 1.34-2.92 3.19.44L12 1.75z"
      fill="#FBBF24"
    />
    <path
      d="M8.2 12.3l2.6 2.6 5.2-5.4"
      fill="none"
      stroke="#000000"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const DEFAULT_TOKEN_FILTERS: FilterState = {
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
  hasWebsite: false
};

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  onFilterChange,
  totalFiltered,
  totalRaw,
}) => {
  const [filterOpen, setFilterOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const updateFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onFilterChange({ ...filters, [key]: value });
  };

  const clearSearch = () => {
    updateFilter('searchQuery', '');
  };

  const resetAllFilters = () => {
    onFilterChange({
      ...DEFAULT_TOKEN_FILTERS,
      searchQuery: filters.searchQuery
    });
  };

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const hasActiveFilters =
    Boolean(filters.searchQuery.trim()) ||
    filters.sortBy !== 'NEWEST' ||
    filters.timeToMigrateMinSec > 0 ||
    filters.timeToMigrateMaxSec < 7200 ||
    filters.marketCapMin > 0 ||
    filters.marketCapMax < 10000000 ||
    filters.top10MinPct > 0 ||
    filters.top10MaxPct < 100 ||
    filters.devHoldingMinPct > 0 ||
    filters.devHoldingMaxPct < 100 ||
    filters.sniperMinPct > 0 ||
    filters.sniperMaxPct < 100 ||
    filters.bundlerMinPct > 0 ||
    filters.bundlerMaxPct < 100 ||
    filters.sharedWalletMinPct > 0 ||
    filters.sharedWalletMaxPct < 100 ||
    filters.sameTimeWindowMinPct > 0 ||
    filters.sameTimeWindowMaxPct < 100 ||
    filters.hftMinPct > 0 ||
    filters.hftMaxPct < 100 ||
    filters.insiderMinPct > 0 ||
    filters.insiderMaxPct < 100 ||
    filters.verifiedOnly ||
    filters.cashbackOnly ||
    filters.hasTwitter ||
    filters.hasTelegram ||
    filters.hasInstagram ||
    filters.hasTiktok ||
    filters.hasYoutube ||
    filters.hasWebsite;

  return (
    <div ref={containerRef} className="relative w-full font-mono select-none">
      
      {/* Top Main Bar: Search Bar + Icon Checkboxes + Filter Drawer Button */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5 rounded-2xl border border-[#232630] bg-[#14151b] p-2.5 sm:px-3 sm:py-2.5 shadow-md">
        
        {/* Left: Search Bar */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400 pointer-events-none" />
            <input
              id="token-search-input"
              type="text"
              value={filters.searchQuery}
              onChange={(e) => updateFilter('searchQuery', e.target.value)}
              placeholder="Search ticker, name, or CA..."
              className="w-full rounded-full border border-neutral-700/80 bg-neutral-900/90 py-1.5 pl-9 pr-8 text-xs text-white placeholder-neutral-500 focus:border-pump-green focus:outline-none focus:ring-1 focus:ring-pump-green font-mono transition-all"
            />
            {filters.searchQuery && (
              <button
                onClick={clearSearch}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-white transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Middle: Icon-Only Quick Checkboxes (Verified, Cashback, Socials) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          
          {/* Verified Toggle (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('verifiedOnly', !filters.verifiedOnly)}
            aria-label="Toggle Verified Only"
            title={filters.verifiedOnly ? 'Verified Only: Active' : 'Filter by Verified Tokens'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.verifiedOnly
                ? 'border-amber-400/80 bg-amber-400/20 shadow-[0_0_10px_rgba(251,191,36,0.3)] ring-1 ring-amber-400'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-amber-400 hover:border-neutral-700'
            }`}
          >
            <VerifiedBadgeIcon className="h-4 w-4" />
          </button>

          {/* Cashback Toggle (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('cashbackOnly', !filters.cashbackOnly)}
            aria-label="Toggle Cashback Only"
            title={filters.cashbackOnly ? 'Cashback Only: Active' : 'Filter by Cashback Enabled'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.cashbackOnly
                ? 'border-emerald-500/80 bg-emerald-500/20 text-emerald-400 shadow-sm ring-1 ring-emerald-500'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-emerald-400 hover:border-neutral-700'
            }`}
          >
            <Coins className="h-3.5 w-3.5" />
          </button>

          {/* Twitter / X (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasTwitter', !filters.hasTwitter)}
            aria-label="Toggle Twitter/X requirement"
            title={filters.hasTwitter ? 'Has Twitter: Active' : 'Filter by Twitter / X'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasTwitter
                ? 'border-neutral-400 bg-neutral-800 text-white shadow-sm ring-1 ring-neutral-400'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-white hover:border-neutral-700'
            }`}
          >
            <XIcon />
          </button>

          {/* Telegram (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasTelegram', !filters.hasTelegram)}
            aria-label="Toggle Telegram requirement"
            title={filters.hasTelegram ? 'Has Telegram: Active' : 'Filter by Telegram'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasTelegram
                ? 'border-sky-400/80 bg-sky-500/20 text-sky-400 shadow-sm ring-1 ring-sky-400'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-sky-400 hover:border-neutral-700'
            }`}
          >
            <TelegramIcon />
          </button>

          {/* Website (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasWebsite', !filters.hasWebsite)}
            aria-label="Toggle Website requirement"
            title={filters.hasWebsite ? 'Has Website: Active' : 'Filter by Website'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasWebsite
                ? 'border-solana-cyan/80 bg-solana-cyan/20 text-solana-cyan shadow-sm ring-1 ring-solana-cyan'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-solana-cyan hover:border-neutral-700'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
          </button>

          {/* Instagram (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasInstagram', !filters.hasInstagram)}
            aria-label="Toggle Instagram requirement"
            title={filters.hasInstagram ? 'Has Instagram: Active' : 'Filter by Instagram'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasInstagram
                ? 'border-pink-500/80 bg-pink-500/20 text-pink-400 shadow-sm ring-1 ring-pink-500'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-pink-400 hover:border-neutral-700'
            }`}
          >
            <InstagramIcon />
          </button>

          {/* TikTok (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasTiktok', !filters.hasTiktok)}
            aria-label="Toggle TikTok requirement"
            title={filters.hasTiktok ? 'Has TikTok: Active' : 'Filter by TikTok'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasTiktok
                ? 'border-neutral-300 bg-neutral-800 text-white shadow-sm ring-1 ring-white'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-white hover:border-neutral-700'
            }`}
          >
            <TikTokIcon />
          </button>

          {/* YouTube (Icon Only) */}
          <button
            type="button"
            onClick={() => updateFilter('hasYoutube', !filters.hasYoutube)}
            aria-label="Toggle YouTube requirement"
            title={filters.hasYoutube ? 'Has YouTube: Active' : 'Filter by YouTube'}
            className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
              filters.hasYoutube
                ? 'border-red-500/80 bg-red-500/20 text-red-500 shadow-sm ring-1 ring-red-500'
                : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:text-red-500 hover:border-neutral-700'
            }`}
          >
            <YouTubeIcon />
          </button>

        </div>

        {/* Right: Drawer Filter Toggle Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterOpen(!filterOpen)}
            aria-expanded={filterOpen}
            aria-label="Open Filter Drawer"
            className={`relative flex h-8 items-center gap-1.5 px-3 rounded-xl transition-all flex-shrink-0 text-xs font-bold ${
              filterOpen
                ? 'bg-pump-green text-black font-extrabold shadow-sm'
                : 'text-neutral-300 hover:text-white bg-neutral-900/90 border border-neutral-800 hover:border-neutral-700'
            }`}
            title="Open Sort & Parameter Filters"
          >
            <Filter className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Parameters</span>
            {hasActiveFilters && (
              <span className="h-2 w-2 rounded-full bg-pump-green ring-2 ring-[#14151b]" />
            )}
          </button>
        </div>

      </div>

      {/* Expanded Filter Drawer / Popover Menu */}
      {filterOpen && (
        <div className="absolute right-0 top-full mt-2 z-50 w-full sm:max-w-3xl rounded-2xl border border-neutral-700 bg-[#141622]/98 p-4 shadow-2xl space-y-4 animate-in fade-in slide-in-from-top-2 backdrop-blur-md max-h-[85vh] overflow-y-auto">
          
          {/* Header Row with Active Count & Reset */}
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-pump-green" />
              <span className="text-sm font-bold text-white">Token Card Parameter Filters</span>
              <span className="rounded bg-neutral-800 px-2 py-0.5 text-[10.5px] text-neutral-300 font-mono">
                {totalFiltered} / {totalRaw} tokens
              </span>
            </div>

            {hasActiveFilters && (
              <button
                onClick={resetAllFilters}
                className="flex items-center gap-1 text-xs text-pump-green hover:underline transition-colors focus-visible:outline-none"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset All</span>
              </button>
            )}
          </div>

          {/* 1. Sort Selection: NEWEST and OLDEST Only */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-neutral-400 uppercase">
              <ArrowUpDown className="h-3 w-3 text-solana-purple" />
              <span>Sort Order (Migrated At)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateFilter('sortBy', 'NEWEST')}
                className={`rounded-xl py-2 px-3 text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 ${
                  filters.sortBy === 'NEWEST'
                    ? 'bg-pump-green/20 border border-pump-green text-pump-green font-extrabold shadow-sm'
                    : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800'
                }`}
              >
                <span>⚡ Newest (migrated at)</span>
              </button>
              <button
                type="button"
                onClick={() => updateFilter('sortBy', 'OLDEST')}
                className={`rounded-xl py-2 px-3 text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 ${
                  filters.sortBy === 'OLDEST'
                    ? 'bg-solana-cyan/20 border border-solana-cyan text-solana-cyan font-extrabold shadow-sm'
                    : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-800'
                }`}
              >
                <span>⏳ Oldest (migrated at)</span>
              </button>
            </div>
          </div>

          {/* 2. Checkboxes / Toggles: Only Icons */}
          <div className="space-y-1.5 pt-1 border-t border-neutral-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
              <span>Badges &amp; Social Links</span>
              <span className="text-[10px] text-neutral-500 font-normal">Click icon to toggle</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
              
              {/* Verified */}
              <button
                type="button"
                onClick={() => updateFilter('verifiedOnly', !filters.verifiedOnly)}
                title="Verified Only"
                aria-label="Verified Only"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.verifiedOnly
                    ? 'border-amber-400/80 bg-amber-400/20 shadow-sm ring-1 ring-amber-400'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <VerifiedBadgeIcon className="h-5 w-5" />
                <span className="text-[9px] font-bold text-amber-400">Verified</span>
              </button>

              {/* Cashback */}
              <button
                type="button"
                onClick={() => updateFilter('cashbackOnly', !filters.cashbackOnly)}
                title="Cashback Only"
                aria-label="Cashback Only"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.cashbackOnly
                    ? 'border-emerald-500/80 bg-emerald-500/20 shadow-sm ring-1 ring-emerald-500'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <Coins className="h-5 w-5 text-emerald-400" />
                <span className="text-[9px] font-bold text-emerald-400">Cashback</span>
              </button>

              {/* Twitter / X */}
              <button
                type="button"
                onClick={() => updateFilter('hasTwitter', !filters.hasTwitter)}
                title="Twitter / X"
                aria-label="Twitter / X"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasTwitter
                    ? 'border-neutral-300 bg-neutral-800 text-white shadow-sm ring-1 ring-white'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <XIcon className="h-5 w-5" />
                <span className="text-[9px] font-bold text-neutral-300">Twitter</span>
              </button>

              {/* Telegram */}
              <button
                type="button"
                onClick={() => updateFilter('hasTelegram', !filters.hasTelegram)}
                title="Telegram"
                aria-label="Telegram"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasTelegram
                    ? 'border-sky-400/80 bg-sky-500/20 text-sky-400 shadow-sm ring-1 ring-sky-400'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <TelegramIcon className="h-5 w-5 text-sky-400" />
                <span className="text-[9px] font-bold text-sky-400">Telegram</span>
              </button>

              {/* Website */}
              <button
                type="button"
                onClick={() => updateFilter('hasWebsite', !filters.hasWebsite)}
                title="Website"
                aria-label="Website"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasWebsite
                    ? 'border-solana-cyan/80 bg-solana-cyan/20 text-solana-cyan shadow-sm ring-1 ring-solana-cyan'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <Globe className="h-5 w-5 text-solana-cyan" />
                <span className="text-[9px] font-bold text-solana-cyan">Website</span>
              </button>

              {/* Instagram */}
              <button
                type="button"
                onClick={() => updateFilter('hasInstagram', !filters.hasInstagram)}
                title="Instagram"
                aria-label="Instagram"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasInstagram
                    ? 'border-pink-500/80 bg-pink-500/20 text-pink-400 shadow-sm ring-1 ring-pink-500'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <InstagramIcon className="h-5 w-5 text-pink-400" />
                <span className="text-[9px] font-bold text-pink-400">Instagram</span>
              </button>

              {/* TikTok */}
              <button
                type="button"
                onClick={() => updateFilter('hasTiktok', !filters.hasTiktok)}
                title="TikTok"
                aria-label="TikTok"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasTiktok
                    ? 'border-neutral-300 bg-neutral-800 text-white shadow-sm ring-1 ring-white'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <TikTokIcon className="h-5 w-5 text-white" />
                <span className="text-[9px] font-bold text-white">TikTok</span>
              </button>

              {/* YouTube */}
              <button
                type="button"
                onClick={() => updateFilter('hasYoutube', !filters.hasYoutube)}
                title="YouTube"
                aria-label="YouTube"
                className={`flex flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs transition-all ${
                  filters.hasYoutube
                    ? 'border-red-500/80 bg-red-500/20 text-red-500 shadow-sm ring-1 ring-red-500'
                    : 'border-neutral-800 bg-neutral-900/80 text-neutral-500 hover:border-neutral-700 hover:text-white'
                }`}
              >
                <YouTubeIcon className="h-5 w-5 text-red-500" />
                <span className="text-[9px] font-bold text-red-500">YouTube</span>
              </button>

            </div>
          </div>

          {/* 3. All Token Card Parameter Range Controls (Min/Max inputs + Dual Min/Max Sliders) */}
          <div className="space-y-3 pt-1 border-t border-neutral-800">
            <div className="flex items-center justify-between text-[11px] font-bold text-neutral-400 uppercase">
              <span>Token Card Parameters (Min &amp; Max Range Controls)</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              
              {/* 1. Time to Migrate */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-solana-cyan">
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-solana-cyan flex-shrink-0" />
                    <span>Time to Migrate</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.timeToMigrateMinSec}s - {filters.timeToMigrateMaxSec >= 7200 ? '∞' : `${filters.timeToMigrateMaxSec}s`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.timeToMigrateMaxSec}
                    value={filters.timeToMigrateMinSec}
                    onChange={(e) => updateFilter('timeToMigrateMinSec', Math.max(0, Math.min(filters.timeToMigrateMaxSec, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min 0s"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.timeToMigrateMinSec}
                    max="86400"
                    value={filters.timeToMigrateMaxSec}
                    onChange={(e) => updateFilter('timeToMigrateMaxSec', Math.max(filters.timeToMigrateMinSec, Number(e.target.value)))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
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
                  ariaLabelPrefix="Time to Migrate"
                  onChange={(min, max) => onFilterChange({ ...filters, timeToMigrateMinSec: min, timeToMigrateMaxSec: max })}
                />
              </div>

              {/* 2. Market Cap USD */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-pump-green">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5 text-pump-green flex-shrink-0" />
                    <span>Market Cap ($)</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    ${formatCompactNumber(filters.marketCapMin)} - ${formatCompactNumber(filters.marketCapMax)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.marketCapMax}
                    value={filters.marketCapMin}
                    onChange={(e) => updateFilter('marketCapMin', Math.max(0, Math.min(filters.marketCapMax, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min $"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.marketCapMin}
                    max="100000000"
                    value={filters.marketCapMax}
                    onChange={(e) => updateFilter('marketCapMax', Math.max(filters.marketCapMin, Number(e.target.value)))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max $"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={1000000}
                  step={5000}
                  minVal={filters.marketCapMin}
                  maxVal={filters.marketCapMax}
                  accentHex="#14F195"
                  ariaLabelPrefix="Market Cap"
                  onChange={(min, max) => onFilterChange({ ...filters, marketCapMin: min, marketCapMax: max })}
                />
              </div>

              {/* 3. Top 10 % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                  <div className="flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
                    <span>Top 10 %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.top10MinPct}% - {filters.top10MaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.top10MaxPct}
                    value={filters.top10MinPct}
                    onChange={(e) => updateFilter('top10MinPct', Math.max(0, Math.min(filters.top10MaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.top10MinPct}
                    max="100"
                    value={filters.top10MaxPct}
                    onChange={(e) => updateFilter('top10MaxPct', Math.max(filters.top10MinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.top10MinPct}
                  maxVal={filters.top10MaxPct}
                  accentHex="#34D399"
                  ariaLabelPrefix="Top 10 %"
                  onChange={(min, max) => onFilterChange({ ...filters, top10MinPct: min, top10MaxPct: max })}
                />
              </div>

              {/* 4. Dev Holding % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-amber-400">
                  <div className="flex items-center gap-1.5">
                    <ChefHat className="h-3.5 w-3.5 text-amber-400 flex-shrink-0" />
                    <span>Dev Holding %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.devHoldingMinPct}% - {filters.devHoldingMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.devHoldingMaxPct}
                    value={filters.devHoldingMinPct}
                    onChange={(e) => updateFilter('devHoldingMinPct', Math.max(0, Math.min(filters.devHoldingMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.devHoldingMinPct}
                    max="100"
                    value={filters.devHoldingMaxPct}
                    onChange={(e) => updateFilter('devHoldingMaxPct', Math.max(filters.devHoldingMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.devHoldingMinPct}
                  maxVal={filters.devHoldingMaxPct}
                  accentHex="#FBBF24"
                  ariaLabelPrefix="Dev Holding %"
                  onChange={(min, max) => onFilterChange({ ...filters, devHoldingMinPct: min, devHoldingMaxPct: max })}
                />
              </div>

              {/* 5. Top 50 Sniper % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-rose-400">
                  <div className="flex items-center gap-1.5">
                    <Target className="h-3.5 w-3.5 text-rose-400 flex-shrink-0" />
                    <span>Top 50 Sniper %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.sniperMinPct}% - {filters.sniperMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.sniperMaxPct}
                    value={filters.sniperMinPct}
                    onChange={(e) => updateFilter('sniperMinPct', Math.max(0, Math.min(filters.sniperMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.sniperMinPct}
                    max="100"
                    value={filters.sniperMaxPct}
                    onChange={(e) => updateFilter('sniperMaxPct', Math.max(filters.sniperMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.sniperMinPct}
                  maxVal={filters.sniperMaxPct}
                  accentHex="#FB7185"
                  ariaLabelPrefix="Top 50 Sniper %"
                  onChange={(min, max) => onFilterChange({ ...filters, sniperMinPct: min, sniperMaxPct: max })}
                />
              </div>

              {/* 6. Top 50 Bundler % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-400">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-emerald-400 flex-shrink-0" />
                    <span>Top 50 Bundler %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.bundlerMinPct}% - {filters.bundlerMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.bundlerMaxPct}
                    value={filters.bundlerMinPct}
                    onChange={(e) => updateFilter('bundlerMinPct', Math.max(0, Math.min(filters.bundlerMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.bundlerMinPct}
                    max="100"
                    value={filters.bundlerMaxPct}
                    onChange={(e) => updateFilter('bundlerMaxPct', Math.max(filters.bundlerMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.bundlerMinPct}
                  maxVal={filters.bundlerMaxPct}
                  accentHex="#34D399"
                  ariaLabelPrefix="Top 50 Bundler %"
                  onChange={(min, max) => onFilterChange({ ...filters, bundlerMinPct: min, bundlerMaxPct: max })}
                />
              </div>

              {/* 7. Shared Wallet % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-purple-300">
                  <div className="flex items-center gap-1.5">
                    <Network className="h-3.5 w-3.5 text-purple-400 flex-shrink-0" />
                    <span>Shared Wallet %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.sharedWalletMinPct}% - {filters.sharedWalletMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.sharedWalletMaxPct}
                    value={filters.sharedWalletMinPct}
                    onChange={(e) => updateFilter('sharedWalletMinPct', Math.max(0, Math.min(filters.sharedWalletMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.sharedWalletMinPct}
                    max="100"
                    value={filters.sharedWalletMaxPct}
                    onChange={(e) => updateFilter('sharedWalletMaxPct', Math.max(filters.sharedWalletMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.sharedWalletMinPct}
                  maxVal={filters.sharedWalletMaxPct}
                  accentHex="#C084FC"
                  ariaLabelPrefix="Shared Wallet %"
                  onChange={(min, max) => onFilterChange({ ...filters, sharedWalletMinPct: min, sharedWalletMaxPct: max })}
                />
              </div>

              {/* 8. Same Time Window % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-blue-400">
                  <div className="flex items-center gap-1.5">
                    <Hourglass className="h-3.5 w-3.5 text-blue-400 flex-shrink-0" />
                    <span>Same Time Window %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.sameTimeWindowMinPct}% - {filters.sameTimeWindowMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.sameTimeWindowMaxPct}
                    value={filters.sameTimeWindowMinPct}
                    onChange={(e) => updateFilter('sameTimeWindowMinPct', Math.max(0, Math.min(filters.sameTimeWindowMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.sameTimeWindowMinPct}
                    max="100"
                    value={filters.sameTimeWindowMaxPct}
                    onChange={(e) => updateFilter('sameTimeWindowMaxPct', Math.max(filters.sameTimeWindowMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.sameTimeWindowMinPct}
                  maxVal={filters.sameTimeWindowMaxPct}
                  accentHex="#60A5FA"
                  ariaLabelPrefix="Same Time Window %"
                  onChange={(min, max) => onFilterChange({ ...filters, sameTimeWindowMinPct: min, sameTimeWindowMaxPct: max })}
                />
              </div>

              {/* 9. High Frequency Trader / Bots % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
                  <div className="flex items-center gap-1.5">
                    <Bot className="h-3.5 w-3.5 text-cyan-300 flex-shrink-0" />
                    <span>High Frequency Trader %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.hftMinPct}% - {filters.hftMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.hftMaxPct}
                    value={filters.hftMinPct}
                    onChange={(e) => updateFilter('hftMinPct', Math.max(0, Math.min(filters.hftMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.hftMinPct}
                    max="100"
                    value={filters.hftMaxPct}
                    onChange={(e) => updateFilter('hftMaxPct', Math.max(filters.hftMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.hftMinPct}
                  maxVal={filters.hftMaxPct}
                  accentHex="#67E8F9"
                  ariaLabelPrefix="High Frequency Trader %"
                  onChange={(min, max) => onFilterChange({ ...filters, hftMinPct: min, hftMaxPct: max })}
                />
              </div>

              {/* 10. 0-Buy Insider Supply % */}
              <div className="rounded-xl border border-neutral-800 bg-[#0d0e15] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-cluster-alert">
                  <div className="flex items-center gap-1.5">
                    <Coins className="h-3.5 w-3.5 text-cluster-alert flex-shrink-0" />
                    <span>0-Buy Insider Supply %</span>
                  </div>
                  <span className="text-[10.5px] text-neutral-300 font-mono">
                    {filters.insiderMinPct}% - {filters.insiderMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max={filters.insiderMaxPct}
                    value={filters.insiderMinPct}
                    onChange={(e) => updateFilter('insiderMinPct', Math.max(0, Math.min(filters.insiderMaxPct, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Min %"
                  />
                  <span className="text-neutral-400 text-xs font-bold">to</span>
                  <input
                    type="number"
                    min={filters.insiderMinPct}
                    max="100"
                    value={filters.insiderMaxPct}
                    onChange={(e) => updateFilter('insiderMaxPct', Math.max(filters.insiderMinPct, Math.min(100, Number(e.target.value))))}
                    className="w-1/2 rounded-lg border border-neutral-700 bg-neutral-900 px-2 py-1 text-xs text-white font-mono focus:outline-none"
                    placeholder="Max %"
                  />
                </div>
                <DualRangeSlider
                  min={0}
                  max={100}
                  step={1}
                  minVal={filters.insiderMinPct}
                  maxVal={filters.insiderMaxPct}
                  accentHex="#FF3B30"
                  ariaLabelPrefix="0-Buy Insider Supply %"
                  onChange={(min, max) => onFilterChange({ ...filters, insiderMinPct: min, insiderMaxPct: max })}
                />
              </div>

            </div>
          </div>

          {/* Close / Apply Footer */}
          <div className="pt-2 border-t border-neutral-800 flex justify-end">
            <button
              onClick={() => setFilterOpen(false)}
              className="rounded-xl bg-pump-green text-black font-extrabold hover:bg-pump-green/90 px-5 py-2 text-xs transition-colors shadow-md"
            >
              Done
            </button>
          </div>

        </div>
      )}

    </div>
  );
};
