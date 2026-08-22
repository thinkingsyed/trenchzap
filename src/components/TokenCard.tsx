import React, { useState, useEffect, useRef } from 'react';
import {
  Pill,
  Check,
  Copy,
  ChefHat,
  Target,
  Sparkles,
  Clock,
  Globe,
  Users,
  Layers,
  Network,
  Hourglass,
  Bot,
  Flame,
  Coins,
  DollarSign,
  Rocket,
  GraduationCap
} from 'lucide-react';
import { TokenRecord } from '../types/token';
import {
  truncateAddress,
  resolveImageUrl,
  formatCustomDateTime,
  formatBondDuration,
  formatCompactNumber,
  formatTimeAgo
} from '../utils/formatters';

interface TokenCardProps {
  token: TokenRecord;
  onInspectClusters: (token: TokenRecord) => void;
}

// Custom brand SVGs for pixel-perfect social icons
const XIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.75-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
  </svg>
);

const InstagramIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

const TikTokIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
  </svg>
);

const YouTubeIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
  </svg>
);

export const TerminalPadreIcon: React.FC<{ className?: string }> = ({ className = 'h-3 w-3 sm:h-3.5 sm:w-3.5' }) => (
  <svg viewBox="0 0 200 200" fill="none" className={className} aria-hidden="true">
    <path d="M65.6522 67.9652L134.351 132.028L103.162 165.474C85.4722 184.444 55.7523 185.482 36.7817 167.791C17.8109 150.101 16.7731 120.381 34.4636 101.411L65.6522 67.9652Z" fill="currentColor" fillOpacity="0.4" />
    <path d="M48.1521 117.722C43.1454 124.601 36.8195 141.291 51.571 153.02" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
    <path d="M163.219 32.2039C182.19 49.8941 183.228 79.6143 165.539 98.5851L103.162 165.476L102.324 166.354C84.5454 184.476 55.4538 185.208 36.7796 167.795L35.9048 166.956C17.7825 149.178 17.0489 120.088 34.463 101.413L96.8402 34.5221C114.53 15.5529 144.25 14.5147 163.219 32.2039ZM68.8834 82.9977L43.6884 110.016C30.7493 123.892 31.5074 145.63 45.3823 158.569C59.2581 171.508 80.9975 170.749 93.9367 156.874L119.132 129.855L68.8834 82.9977ZM154.617 41.4294C140.742 28.4913 119.005 29.2507 106.066 43.1248L80.1046 70.9645L130.353 117.822L156.314 89.9822C169.252 76.1066 168.492 54.3683 154.617 41.4294Z" fill="currentColor" />
  </svg>
);

// Interactive Parameter Pop-up Chip Component
interface ParamChipProps {
  id: string;
  icon: React.ReactNode;
  value: string;
  label: string;
  description: string;
  badgeClass: string;
  textClass: string;
  activePopup: string | null;
  setActivePopup: (id: string | null) => void;
}

const ParamChip: React.FC<ParamChipProps> = ({
  id,
  icon,
  value,
  label,
  description,
  badgeClass,
  textClass,
  activePopup,
  setActivePopup,
}) => {
  const isOpen = activePopup === id;
  const chipRef = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={chipRef}
      className="relative group/param inline-flex"
      onMouseEnter={() => setActivePopup(id)}
      onMouseLeave={() => {
        if (activePopup === id) setActivePopup(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        setActivePopup(isOpen ? null : id);
      }}
    >
      {/* Parameter Chip Badge: Icon + Value (Takes exact needed space) */}
      <button
        type="button"
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-all duration-150 cursor-pointer shadow-sm hover:scale-[1.03] active:scale-[0.97] ${badgeClass} ${textClass}`}
        title={`${label}: ${value}`}
      >
        <span className="flex-shrink-0 opacity-90 scale-95 sm:scale-100">{icon}</span>
        <span className="font-mono font-extrabold tracking-tight whitespace-nowrap">{value}</span>
      </button>

      {/* Pop-up Floating Card (Hover or Tap/Click) */}
      <div
        className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-48 sm:w-56 max-w-[85vw] rounded-xl border border-neutral-700 bg-[#12141e]/98 p-2 sm:p-2.5 text-xs font-mono shadow-2xl backdrop-blur-md transition-all duration-200 pointer-events-none ${
          isOpen
            ? 'opacity-100 scale-100 translate-y-0 visible'
            : 'opacity-0 scale-95 translate-y-1 invisible group-hover/param:opacity-100 group-hover/param:scale-100 group-hover/param:translate-y-0 group-hover/param:visible'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Icon + Parameter Name */}
        <div className="flex items-center gap-1.5 border-b border-neutral-800 pb-1 mb-1">
          <span className={`${textClass} flex-shrink-0`}>{icon}</span>
          <span className="font-bold text-white text-[10.5px] sm:text-[11px] leading-tight truncate">
            {label}
          </span>
          <span className={`ml-auto font-extrabold text-[10.5px] sm:text-[11px] ${textClass}`}>
            {value}
          </span>
        </div>

        {/* Description / Explanation */}
        <p className="text-[9.5px] sm:text-[10px] text-neutral-300 font-sans leading-relaxed">
          {description}
        </p>

        {/* Triangle Arrow Pointer */}
        <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[1px] border-solid border-t-[#12141e] border-t-8 border-x-transparent border-x-6 border-b-0 filter drop-shadow(0 2px 2px rgba(0,0,0,0.5))" />
      </div>
    </div>
  );
};

export const TokenCardComponent: React.FC<TokenCardProps> = ({ token, onInspectClusters }) => {
  const [copied, setCopied] = useState(false);
  const [activePopup, setActivePopup] = useState<string | null>(null);


  const copyContract = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(token.mint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const [imgSrc, setImgSrc] = useState(() => resolveImageUrl(token.image_uri, token.mint));

  useEffect(() => {
    setImgSrc(resolveImageUrl(token.image_uri, token.mint));
  }, [token.image_uri, token.mint]);

  // Formatted Timestamps (relative "ago" and full date/time)
  const createdAgo = formatTimeAgo(token.created_timestamp);
  const migratedAgo = formatTimeAgo(token.migrated_timestamp || token.migration_detected_at);
  const createdFullStr = formatCustomDateTime(token.created_timestamp);
  const migratedFullStr = formatCustomDateTime(token.migrated_timestamp || token.migration_detected_at);

  // Time to Migrate (Duration in MM:WW:DD hh:mm:ss)
  const bondDurationMs =
    token.bond_time_ms ||
    Math.max(1000, (token.migrated_timestamp || Date.now()) - (token.created_timestamp || Date.now()));
  const bondDurationInfo = formatBondDuration(bondDurationMs);

  // Contract Address Short Display
  const shortCA = token.mint.endsWith('pump')
    ? `${token.mint.slice(0, 3)}...pump`
    : truncateAddress(token.mint, 3, 3);

  // Clamped Metrics (0% to 100%) from Backend Engine
  const devHoldingPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.devHoldingPercentage ?? 0).toFixed(1)))
  );

  const top10Pct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.top10Percentage ?? 0).toFixed(1)))
  );

  const top50SniperPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.top50SniperPercentage ?? 0).toFixed(1)))
  );

  const top50BundlerPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.top50BundlerPercentage ?? 0).toFixed(1)))
  );

  const sharedWalletPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.sharedWalletPercentage ?? 0).toFixed(1)))
  );

  const sameTimeWindowPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.sameTimeWindowPercentage ?? 0).toFixed(1)))
  );

  const hftPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.hftPercentage ?? 0).toFixed(1)))
  );

  const insiderPct = Math.min(
    100,
    Math.max(
      0,
      Number(
        (token.clusterMetrics?.insiderPercentage ??
          token.insiderAuditSummary?.insiderSupplyPercentage ??
          0).toFixed(1)
      )
    )
  );

  const freshSupplyPct = Math.min(
    100,
    Math.max(0, Number((token.clusterMetrics?.freshSupplyPercentage ?? 0).toFixed(1)))
  );

  const freshWalletCount = token.clusterMetrics?.freshWalletCount ?? 0;

  // Line 5 Narrative
  const narrativeStory = token.narrative?.story || token.description;
  const isVerified = Boolean(token.verified);
  const isCashback = Boolean(token.is_cashback_enabled);


  return (
    <div
      onClick={() => onInspectClusters(token)}
      className="group relative flex flex-col gap-2.5 rounded-2xl border border-[#232630] bg-[#12141c] hover:border-[#3d4255] transition-all duration-200 p-2.5 sm:p-3.5 shadow-lg w-full font-mono text-xs cursor-pointer select-none hover:shadow-2xl hover:bg-[#151722]"
    >
      {/* Upper Section: Left Column (Image, CA, Created at, Migrated at) + Right Column */}
      <div className="flex flex-row items-stretch gap-2.5 sm:gap-3.5 min-w-0 w-full">
        
        {/* ========================================================================= */}
        {/* LEFT COLUMN: Image (Verified badge) & CA below                           */}
        {/* ========================================================================= */}
        <div className="flex flex-col items-center sm:items-start flex-shrink-0 w-16 sm:w-20 space-y-1.5 border-r border-[#1f2330] pr-2.5 sm:pr-3.5">
          
          {/* Token Image Container (Square shape with glowing yellow border if verified) */}
          <div
            className={`relative h-16 w-16 sm:h-20 sm:w-20 rounded-xl sm:rounded-2xl p-0.5 bg-[#0b0c10] mx-auto sm:mx-0 transition-all ${
              isVerified
                ? 'border-2 border-[#fbbf24] shadow-[0_0_15px_rgba(251,191,36,0.4)]'
                : 'border border-neutral-700/80 shadow-md'
            }`}
          >
            {/* Inner Image */}
            <img
              src={imgSrc}
              alt={token.name}
              onError={() =>
                setImgSrc(`https://api.dicebear.com/7.x/identicon/svg?seed=${token.mint}`)
              }
              className="h-full w-full rounded-lg sm:rounded-xl object-cover"
            />

            {/* Bottom-Right Badge: Pure Golden Verified Starburst with Black Tick */}
            {isVerified && (
              <div
                className="absolute -bottom-2 -right-2 z-20 flex items-center justify-center filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)] cursor-default"
                title="Verified Token"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6 sm:h-7 sm:w-7 overflow-visible">
                  {/* Dark outline backing */}
                  <path
                    d="M12 1.75l2.48 2.03 3.19-.44 1.34 2.92 3.03 1.07-.17 3.22 2.37 2.19-1.68 2.74.96 3.07-2.88 1.44-.7 3.14-3.21-.29-2.03 2.48-2.73-1.69-2.73 1.69-2.03-2.48-3.21.29-.7-3.14-2.88-1.44.96-3.07-1.68-2.74 2.37-2.19-.17-3.22 3.03-1.07 1.34-2.92 3.19.44L12 1.75z"
                    fill="#12141c"
                    stroke="#12141c"
                    strokeWidth="2.2"
                  />
                  {/* Golden Yellow Starburst Body */}
                  <path
                    d="M12 1.75l2.48 2.03 3.19-.44 1.34 2.92 3.03 1.07-.17 3.22 2.37 2.19-1.68 2.74.96 3.07-2.88 1.44-.7 3.14-3.21-.29-2.03 2.48-2.73-1.69-2.73 1.69-2.03-2.48-3.21.29-.7-3.14-2.88-1.44.96-3.07-1.68-2.74 2.37-2.19-.17-3.22 3.03-1.07 1.34-2.92 3.19.44L12 1.75z"
                    fill="#FBBF24"
                  />
                  {/* Bold Black Checkmark / Tick */}
                  <path
                    d="M8.2 12.3l2.6 2.6 5.2-5.4"
                    fill="none"
                    stroke="#000000"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            )}
          </div>

          {/* Contract Address below Image */}
          <div className="w-full text-center sm:text-left">
            <button
              onClick={copyContract}
              className="group/ca inline-flex items-center justify-center gap-1 rounded-md px-1.5 py-0.5 bg-neutral-900/80 border border-neutral-800 text-[10px] sm:text-[11px] font-mono text-neutral-300 hover:text-white hover:border-neutral-700 transition-all w-full"
              title={`Click to copy: ${token.mint}`}
            >
              <span className="text-neutral-200 truncate">{shortCA}</span>
              {copied ? (
                <Check className="h-2.5 w-2.5 text-pump-green flex-shrink-0 animate-scale-in" />
              ) : (
                <Copy className="h-2 w-2 text-neutral-500 group-hover/ca:text-neutral-300 flex-shrink-0" />
              )}
            </button>
          </div>

        </div>

        {/* ========================================================================= */}
        {/* RIGHT SIDE: Name/Symbol/MC, Time to Migrate, Socials/Websites, Narrative */}
        {/* ========================================================================= */}
        <div className="flex flex-1 flex-col justify-between min-w-0 space-y-1.5 sm:space-y-2">
          
          {/* ======================================================================= */}
          {/* 1st Line: Name, Symbol, Verified badge, Market Cap                     */}
          {/* ======================================================================= */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
            <div className="flex items-baseline gap-1.5 sm:gap-2 min-w-0 overflow-hidden">
              <span className="font-extrabold text-white text-sm sm:text-base tracking-tight uppercase truncate">
                {token.symbol}
              </span>
              <span className="font-medium text-neutral-400 text-[11px] sm:text-xs truncate">
                {token.name}
              </span>
              {isVerified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/50 px-1.5 py-0.5 text-[9px] font-bold text-amber-400 shadow-sm shadow-amber-500/15">
                  <svg className="h-2.5 w-2.5 fill-current" viewBox="0 0 24 24">
                    <path fillRule="evenodd" d="M8.603 3.799A4.49 4.49 0 0112 2.25c1.357 0 2.573.6 3.397 1.549a4.49 4.49 0 013.498 1.307 4.491 4.491 0 011.307 3.497A4.49 4.49 0 0121.75 12a4.49 4.49 0 01-1.549 3.397 4.491 4.491 0 01-1.307 3.497 4.491 4.491 0 01-3.497 1.307A4.49 4.49 0 0112 21.75a4.49 4.49 0 01-3.397-1.549 4.49 4.49 0 01-3.498-1.306 4.491 4.491 0 01-1.307-3.498A4.49 4.49 0 012.25 12c0-1.357.6-2.573 1.549-3.397a4.49 4.49 0 011.307-3.497 4.49 4.49 0 013.497-1.307zm7.007 6.387a.75.75 0 10-1.22-.872l-3.236 4.53L9.53 12.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.14-.094l3.75-5.25z" clipRule="evenodd" />
                  </svg>
                  <span>VERIFIED</span>
                </span>
              )}
            </div>

            {/* Market Cap Tag */}
            <div className="flex items-center gap-0.5 sm:gap-1 rounded-full border border-neutral-800 bg-neutral-900/90 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-neutral-200 ml-auto flex-shrink-0">
              <DollarSign className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-pump-green -mr-0.5" />
              <span>{formatCompactNumber(token.usd_market_cap || token.market_cap * 150)}</span>
            </div>
          </div>

          {/* ======================================================================= */}
          {/* 2nd Line: Time to Migrate, Created at, Migrated at                     */}
          {/* ======================================================================= */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-xs flex-wrap min-w-0">
            
            {/* 1. Time to Migrate Badge in human-readable format */}
            <div
              className="relative group/timermigrate"
              onMouseEnter={() => setActivePopup('timetomigrate')}
              onMouseLeave={() => {
                if (activePopup === 'timetomigrate') setActivePopup(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                setActivePopup(activePopup === 'timetomigrate' ? null : 'timetomigrate');
              }}
            >
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-lg border border-solana-cyan/40 bg-solana-cyan/10 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-solana-cyan font-bold cursor-pointer hover:border-solana-cyan transition-all">
                <Clock className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-solana-cyan flex-shrink-0" />
                <span>{bondDurationInfo.formatted}</span>
              </div>

              {/* Time to Migrate Pop-up */}
              <div
                className={`absolute bottom-full left-0 mb-2 z-50 w-48 sm:w-56 max-w-[85vw] rounded-xl border border-neutral-700 bg-[#12141e]/98 p-2 sm:p-2.5 text-xs font-mono shadow-2xl backdrop-blur-md transition-all duration-200 pointer-events-none ${
                  activePopup === 'timetomigrate'
                    ? 'opacity-100 scale-100 translate-y-0 visible'
                    : 'opacity-0 scale-95 translate-y-1 invisible group-hover/timermigrate:opacity-100 group-hover/timermigrate:scale-100 group-hover/timermigrate:translate-y-0 group-hover/timermigrate:visible'
                }`}
              >
                <div className="flex items-center gap-1.5 border-b border-neutral-800 pb-1 mb-1 text-solana-cyan font-bold text-[10.5px]">
                  <Clock className="h-3 w-3" />
                  <span>Time to Migrate</span>
                </div>
                <p className="text-[9.5px] sm:text-[10px] text-neutral-300 font-sans leading-relaxed">
                  Duration from coin creation to Raydium / PumpSwap migration: <strong className="text-white font-mono">{bondDurationInfo.formatted}</strong>.
                </p>
                <div className="absolute top-full left-6 -mt-[1px] border-solid border-t-[#12141e] border-t-8 border-x-transparent border-x-6 border-b-0 filter drop-shadow(0 2px 2px rgba(0,0,0,0.5))" />
              </div>
            </div>

            {/* 2. Created At Badge (Rocket launch icon with relative "ago" timestamp) */}
            <div
              className="relative group/createdat"
              onMouseEnter={() => setActivePopup('createdat')}
              onMouseLeave={() => {
                if (activePopup === 'createdat') setActivePopup(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                setActivePopup(activePopup === 'createdat' ? null : 'createdat');
              }}
            >
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-lg border border-neutral-800 bg-neutral-900/80 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-neutral-300 cursor-pointer hover:border-neutral-700 transition-all">
                <Rocket className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-amber-400 flex-shrink-0" />
                <span className="text-white font-bold">{createdAgo}</span>
              </div>

              {/* Created At Pop-up */}
              <div
                className={`absolute bottom-full left-0 mb-2 z-50 w-48 sm:w-56 max-w-[85vw] rounded-xl border border-neutral-700 bg-[#12141e]/98 p-2 sm:p-2.5 text-xs font-mono shadow-2xl backdrop-blur-md transition-all duration-200 pointer-events-none ${
                  activePopup === 'createdat'
                    ? 'opacity-100 scale-100 translate-y-0 visible'
                    : 'opacity-0 scale-95 translate-y-1 invisible group-hover/createdat:opacity-100 group-hover/createdat:scale-100 group-hover/createdat:translate-y-0 group-hover/createdat:visible'
                }`}
              >
                <div className="flex items-center gap-1.5 border-b border-neutral-800 pb-1 mb-1 text-amber-400 font-bold text-[10.5px]">
                  <Rocket className="h-3 w-3" />
                  <span>Coin Creation / Launch</span>
                </div>
                <p className="text-[9.5px] sm:text-[10px] text-neutral-300 font-sans leading-relaxed">
                  Launched: <strong className="text-white font-mono">{createdAgo}</strong> (<span className="text-neutral-400 font-mono">{createdFullStr}</span>).
                </p>
                <div className="absolute top-full left-6 -mt-[1px] border-solid border-t-[#12141e] border-t-8 border-x-transparent border-x-6 border-b-0 filter drop-shadow(0 2px 2px rgba(0,0,0,0.5))" />
              </div>
            </div>

            {/* 3. Migrated At Badge (Graduation Cap icon with relative "ago" timestamp) */}
            <div
              className="relative group/migratedat"
              onMouseEnter={() => setActivePopup('migratedat')}
              onMouseLeave={() => {
                if (activePopup === 'migratedat') setActivePopup(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                setActivePopup(activePopup === 'migratedat' ? null : 'migratedat');
              }}
            >
              <div className="flex items-center gap-1 sm:gap-1.5 rounded-lg border border-pump-green/40 bg-pump-green/10 px-1.5 sm:px-2 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-mono text-pump-green font-bold cursor-pointer hover:border-pump-green transition-all">
                <GraduationCap className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-pump-green flex-shrink-0" />
                <span className="text-white font-bold">{migratedAgo}</span>
              </div>

              {/* Migrated At Pop-up */}
              <div
                className={`absolute bottom-full left-0 mb-2 z-50 w-48 sm:w-56 max-w-[85vw] rounded-xl border border-neutral-700 bg-[#12141e]/98 p-2 sm:p-2.5 text-xs font-mono shadow-2xl backdrop-blur-md transition-all duration-200 pointer-events-none ${
                  activePopup === 'migratedat'
                    ? 'opacity-100 scale-100 translate-y-0 visible'
                    : 'opacity-0 scale-95 translate-y-1 invisible group-hover/migratedat:opacity-100 group-hover/migratedat:scale-100 group-hover/migratedat:translate-y-0 group-hover/migratedat:visible'
                }`}
              >
                <div className="flex items-center gap-1.5 border-b border-neutral-800 pb-1 mb-1 text-pump-green font-bold text-[10.5px]">
                  <GraduationCap className="h-3 w-3" />
                  <span>Raydium / PumpSwap Graduation</span>
                </div>
                <p className="text-[9.5px] sm:text-[10px] text-neutral-300 font-sans leading-relaxed">
                  Migrated: <strong className="text-white font-mono">{migratedAgo}</strong> (<span className="text-neutral-400 font-mono">{migratedFullStr}</span>).
                </p>
                <div className="absolute top-full left-6 -mt-[1px] border-solid border-t-[#12141e] border-t-8 border-x-transparent border-x-6 border-b-0 filter drop-shadow(0 2px 2px rgba(0,0,0,0.5))" />
              </div>
            </div>

          </div>

          {/* ======================================================================= */}
          {/* 3rd Line: Socials & Websites (below Time to Migrate line)               */}
          {/* ======================================================================= */}
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap">
            
            {/* Twitter / X */}
            {token.twitter ? (
              <a
                href={token.twitter}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-neutral-300 hover:text-white hover:border-neutral-500 hover:bg-neutral-700 transition-all"
                title={`Twitter / X: ${token.twitter}`}
              >
                <XIcon />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No Twitter link"
              >
                <XIcon />
              </div>
            )}

            {/* Telegram */}
            {token.telegram ? (
              <a
                href={token.telegram}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-sky-400 hover:text-white hover:border-sky-500 hover:bg-sky-600/30 transition-all"
                title={`Telegram: ${token.telegram}`}
              >
                <TelegramIcon />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No Telegram link"
              >
                <TelegramIcon />
              </div>
            )}

            {/* Instagram */}
            {token.instagram ? (
              <a
                href={token.instagram}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-pink-400 hover:text-white hover:border-pink-500 hover:bg-pink-600/30 transition-all"
                title={`Instagram: ${token.instagram}`}
              >
                <InstagramIcon />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No Instagram link"
              >
                <InstagramIcon />
              </div>
            )}

            {/* TikTok */}
            {token.tiktok ? (
              <a
                href={token.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-neutral-200 hover:text-white hover:border-neutral-400 hover:bg-neutral-700 transition-all"
                title={`TikTok: ${token.tiktok}`}
              >
                <TikTokIcon />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No TikTok link"
              >
                <TikTokIcon />
              </div>
            )}

            {/* YouTube */}
            {token.youtube ? (
              <a
                href={token.youtube}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-red-500 hover:text-white hover:border-red-500 hover:bg-red-600/30 transition-all"
                title={`YouTube: ${token.youtube}`}
              >
                <YouTubeIcon />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No YouTube link"
              >
                <YouTubeIcon />
              </div>
            )}

            {/* Website */}
            {token.website ? (
              <a
                href={token.website}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-700 bg-neutral-800/80 text-emerald-400 hover:text-white hover:border-emerald-500 hover:bg-emerald-600/30 transition-all"
                title={`Website: ${token.website}`}
              >
                <Globe className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              </a>
            ) : (
              <div
                className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-neutral-800/60 bg-neutral-900/40 text-neutral-600 cursor-not-allowed"
                title="No Website link"
              >
                <Globe className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
              </div>
            )}

            {/* Pump.fun Link */}
            <a
              href={`https://pump.fun/coin/${token.mint}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-pump-green/50 bg-pump-green/10 text-pump-green hover:bg-pump-green hover:text-black transition-all"
              title="Open Coin on Pump.fun"
            >
              <Pill className="h-2.5 w-2.5 sm:h-3 sm:w-3 -rotate-45" />
            </a>

            {/* Terminal (Padre) Link */}
            <a
              href={`https://trade.padre.gg/trade/solana/${token.mint}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex h-5 w-5 sm:h-6 sm:w-6 items-center justify-center rounded-md border border-emerald-400/50 bg-emerald-950/40 text-emerald-400 hover:bg-emerald-400 hover:text-black transition-all"
              title="Trade on Terminal (Padre)"
            >
              <TerminalPadreIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </a>

            {/* Cashback Badge */}
            {isCashback ? (
              <div
                className="flex items-center gap-0.5 sm:gap-1 rounded-md border border-emerald-500/50 bg-emerald-500/15 px-1 sm:px-1.5 py-0.5 text-[9px] sm:text-[10px] font-bold text-emerald-400 cursor-default"
                title="Cashback Enabled on PumpSwap"
              >
                <Coins className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-emerald-400" />
                <span className="hidden xs:inline">CASHBACK</span>
              </div>
            ) : null}

          </div>

          {/* ======================================================================= */}
          {/* 4th Line: Coin Narrative (below Socials/Websites)                        */}
          {/* ======================================================================= */}
          {narrativeStory ? (
            <div className="rounded-xl border border-solana-purple/30 bg-solana-purple/5 p-1.5 sm:p-2 text-xs space-y-0.5 sm:space-y-1">
              <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-bold text-solana-cyan">
                <div className="flex items-center gap-1">
                  <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-solana-purple animate-pulse flex-shrink-0" />
                  <span className="uppercase tracking-wider">Coin Narrative</span>
                </div>
                {token.narrative?.topTweets && token.narrative.topTweets.length > 0 && (
                  <span className="text-[8.5px] sm:text-[9px] text-neutral-400 font-normal">
                    {token.narrative.topTweets.length} Top Tweets
                  </span>
                )}
              </div>
              <p className="text-neutral-300 text-[10px] sm:text-[11px] leading-relaxed font-sans line-clamp-2">
                {narrativeStory}
              </p>
            </div>
          ) : token.stage === 'migrated' || token.stage === 'fetching_metadata' ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-neutral-900/60 px-2 py-1 sm:px-2.5 sm:py-1.5 text-[9.5px] sm:text-[10px] text-neutral-400">
              <Sparkles className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-solana-cyan animate-pulse flex-shrink-0" />
              <span className="truncate">Analyzing AI narrative &amp; viral origin...</span>
            </div>
          ) : (
            <div className="rounded-xl border border-neutral-800/80 bg-neutral-900/40 p-1.5 sm:p-2 text-[10px] sm:text-[11px] text-neutral-500 italic">
              No coin narrative recorded.
            </div>
          )}

        </div>

      </div>

      {/* ========================================================================= */}
      {/* BOTTOM SECTION: ALL 7 PARAMETER CHIPS IN ONE SINGLE LINE BELOW EVERYTHING */}
      {/* (Even below the left column and "Migrated at")                             */}
      {/* ========================================================================= */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full pt-1.5 sm:pt-2 border-t border-[#1f2330]">
        
        {/* 1. Top 10 % */}
        <ParamChip
          id="top10"
          icon={<Users className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${top10Pct}%`}
          label="Top 10 %"
          description="Combined token supply held by the top 10 largest holders."
          badgeClass={
            top10Pct >= 40
              ? 'border-red-500/40 bg-red-500/10'
              : top10Pct >= 25
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-emerald-500/40 bg-emerald-500/10'
          }
          textClass={
            top10Pct >= 40
              ? 'text-red-400'
              : top10Pct >= 25
              ? 'text-amber-400'
              : 'text-emerald-400'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 2. Dev holding % */}
        <ParamChip
          id="devHolding"
          icon={<ChefHat className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${devHoldingPct}%`}
          label="Dev Holding %"
          description="Percentage of tokens currently held by the original creator / dev wallet."
          badgeClass={
            devHoldingPct > 0
              ? 'border-red-500/40 bg-red-500/10'
              : 'border-emerald-500/40 bg-emerald-500/10'
          }
          textClass={
            devHoldingPct > 0 ? 'text-red-400' : 'text-emerald-400'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 3. Top 50 Sniper % */}
        <ParamChip
          id="top50Sniper"
          icon={<Target className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${top50SniperPct}%`}
          label="Top 50 Sniper %"
          description="Total percentage held by block-0 / early snipe buyers within top 50 holders."
          badgeClass={
            top50SniperPct >= 10
              ? 'border-red-500/40 bg-red-500/10'
              : top50SniperPct > 0
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-emerald-500/40 bg-emerald-500/10'
          }
          textClass={
            top50SniperPct >= 10
              ? 'text-red-400'
              : top50SniperPct > 0
              ? 'text-amber-400'
              : 'text-emerald-400'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 4. Top 50 Bundler % */}
        <ParamChip
          id="top50Bundler"
          icon={<Layers className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${top50BundlerPct}%`}
          label="Top 50 Bundler %"
          description="Total percentage held by coordinated bundle buyers within top 50 holders."
          badgeClass={
            top50BundlerPct >= 10
              ? 'border-red-500/40 bg-red-500/10'
              : top50BundlerPct > 0
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-emerald-500/40 bg-emerald-500/10'
          }
          textClass={
            top50BundlerPct >= 10
              ? 'text-red-400'
              : top50BundlerPct > 0
              ? 'text-amber-400'
              : 'text-emerald-400'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 5. Funded by shared wallet % */}
        <ParamChip
          id="sharedWallet"
          icon={<Network className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${sharedWalletPct}%`}
          label="Funded by Shared Wallet %"
          description="Percentage of tokens held by multiple wallets funded by the exact same parent funder."
          badgeClass={
            sharedWalletPct >= 20
              ? 'border-red-500/40 bg-red-500/10'
              : sharedWalletPct >= 10
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-purple-500/40 bg-purple-500/10'
          }
          textClass={
            sharedWalletPct >= 20
              ? 'text-red-400'
              : sharedWalletPct >= 10
              ? 'text-amber-400'
              : 'text-purple-300'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 6. Funded at the same time window % */}
        <ParamChip
          id="sameTimeWindow"
          icon={<Hourglass className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${sameTimeWindowPct}%`}
          label="Funded at Same Time Window %"
          description="Percentage of supply funded within the same 120-second time clustering window."
          badgeClass={
            sameTimeWindowPct >= 20
              ? 'border-red-500/40 bg-red-500/10'
              : sameTimeWindowPct >= 10
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-blue-500/40 bg-blue-500/10'
          }
          textClass={
            sameTimeWindowPct >= 20
              ? 'text-red-400'
              : sameTimeWindowPct >= 10
              ? 'text-amber-400'
              : 'text-blue-300'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 7. High Frequency Trader % */}
        <ParamChip
          id="hft"
          icon={<Bot className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${hftPct}%`}
          label="High Frequency Trader %"
          description="Percentage held by high-frequency trading bots, automated MEV searchers & rapid snipers."
          badgeClass={
            hftPct >= 15
              ? 'border-red-500/40 bg-red-500/10'
              : hftPct >= 5
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-cyan-500/40 bg-cyan-500/10'
          }
          textClass={
            hftPct >= 15
              ? 'text-red-400'
              : hftPct >= 5
              ? 'text-amber-400'
              : 'text-cyan-300'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 8. 0-Buy Insiders % */}
        <ParamChip
          id="insiders"
          icon={<Coins className="h-3 w-3 sm:h-3.5 sm:w-3.5" />}
          value={`${insiderPct}%`}
          label="0-Buy Insider Supply %"
          description="Percentage of supply held by top 50 wallets that have 0 recorded buys on pump.fun (tokens transferred directly on-chain)."
          badgeClass={
            insiderPct >= 20
              ? 'border-red-500/40 bg-red-500/10'
              : insiderPct >= 10
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-emerald-500/40 bg-emerald-500/10'
          }
          textClass={
            insiderPct >= 20
              ? 'text-red-400'
              : insiderPct >= 10
              ? 'text-amber-400'
              : 'text-emerald-400'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

        {/* 9. Fresh Wallets (<24h) % */}
        <ParamChip
          id="freshWallets"
          icon={<Flame className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-orange-400" />}
          value={`${freshSupplyPct}%`}
          label={`Fresh Wallets (<24h): ${freshWalletCount}`}
          description={`Percentage of supply held by wallets created/funded less than 24 hours prior to trading (${freshWalletCount} disposable burner wallets).`}
          badgeClass={
            freshSupplyPct >= 25
              ? 'border-red-500/40 bg-red-500/10'
              : freshSupplyPct >= 10
              ? 'border-amber-500/40 bg-amber-500/10'
              : 'border-orange-500/40 bg-orange-500/10'
          }
          textClass={
            freshSupplyPct >= 25
              ? 'text-red-400'
              : freshSupplyPct >= 10
              ? 'text-amber-400'
              : 'text-orange-300'
          }
          activePopup={activePopup}
          setActivePopup={setActivePopup}
        />

      </div>
    </div>
  );
};

function areTokenCardPropsEqual(prev: TokenCardProps, next: TokenCardProps): boolean {
  if (prev.token === next.token && prev.onInspectClusters === next.onInspectClusters) return true;
  if (prev.token.mint !== next.token.mint) return false;
  if (prev.token.stage !== next.token.stage) return false;
  if (prev.token.usd_market_cap !== next.token.usd_market_cap) return false;
  if (prev.token.ath_market_cap !== next.token.ath_market_cap) return false;
  if (prev.token.market_cap !== next.token.market_cap) return false;
  if (prev.token.verified !== next.token.verified) return false;
  if (prev.token.is_cashback_enabled !== next.token.is_cashback_enabled) return false;
  if (prev.token.name !== next.token.name || prev.token.symbol !== next.token.symbol) return false;
  if (prev.token.image_uri !== next.token.image_uri) return false;
  if (prev.token.clusterMetrics?.riskLevel !== next.token.clusterMetrics?.riskLevel) return false;
  if (prev.token.clusterMetrics?.totalClusteredPercentage !== next.token.clusterMetrics?.totalClusteredPercentage) return false;
  if (prev.token.topHolders?.length !== next.token.topHolders?.length) return false;
  if (prev.token.narrative?.story !== next.token.narrative?.story) return false;
  if (prev.onInspectClusters !== next.onInspectClusters) return false;
  return true;
}

export const TokenCard = React.memo(TokenCardComponent, areTokenCardPropsEqual);

