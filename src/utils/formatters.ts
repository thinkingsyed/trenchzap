/**
 * Format numbers into 100, 1k, 1M, 1B compact representation
 */
export function formatCompactNumber(num: number | undefined | null, prefix = ''): string {
  if (num === undefined || num === null || isNaN(num)) return `${prefix}0`;
  
  const abs = Math.abs(num);
  let formatted = '';

  if (abs >= 1_000_000_000) {
    formatted = (num / 1_000_000_000).toFixed(abs >= 10_000_000_000 ? 1 : 2) + 'B';
  } else if (abs >= 1_000_000) {
    formatted = (num / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2) + 'M';
  } else if (abs >= 1_000) {
    formatted = (num / 1_000).toFixed(abs >= 10_000 ? 1 : 1) + 'k';
  } else {
    formatted = num.toLocaleString('en-US', { maximumFractionDigits: 1 });
  }

  // Remove trailing .0k or .00M if clean
  formatted = formatted.replace(/\.0+([kMB])$/, '$1');
  return `${prefix}${formatted}`;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

/**
 * Format timestamp into relative "ago" format (e.g. "2m ago", "14m ago", "1h ago", "2d ago", "just now", "45s ago")
 */
export function formatTimeAgo(timestampMsOrSec: number | string | undefined | null): string {
  if (!timestampMsOrSec) return '--';
  
  let ms: number;
  if (typeof timestampMsOrSec === 'string') {
    const num = Number(timestampMsOrSec);
    if (!isNaN(num)) {
      ms = num > 10000000000 ? num : num * 1000;
    } else {
      const parsed = Date.parse(timestampMsOrSec);
      ms = !isNaN(parsed) ? parsed : Date.now();
    }
  } else {
    ms = timestampMsOrSec > 10000000000 ? timestampMsOrSec : timestampMsOrSec * 1000;
  }

  if (isNaN(ms) || ms <= 0) return '--';

  const elapsedSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  
  if (elapsedSec < 10) return 'just now';
  if (elapsedSec < 60) return `${elapsedSec}s ago`;
  
  const minutes = Math.floor(elapsedSec / 60);
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.floor(elapsedSec / 3600);
  if (hours < 24) return `${hours}h ago`;
  
  const days = Math.floor(elapsedSec / 86400);
  if (days < 30) return `${days}d ago`;
  
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  
  const years = Math.floor(days / 365);
  return `${years}y ago`;
}

/**
 * Format timestamp into human-readable format: "MMM DD, HH:mm:ss" (e.g. "Aug 13, 01:09:09")
 */
export function formatCustomDateTime(timestampMsOrSec: number | string | undefined | null): string {
  if (!timestampMsOrSec) return '--';
  
  let ms: number;
  if (typeof timestampMsOrSec === 'string') {
    const num = Number(timestampMsOrSec);
    if (!isNaN(num)) {
      ms = num > 10000000000 ? num : num * 1000;
    } else {
      const parsed = Date.parse(timestampMsOrSec);
      ms = !isNaN(parsed) ? parsed : Date.now();
    }
  } else {
    ms = timestampMsOrSec > 10000000000 ? timestampMsOrSec : timestampMsOrSec * 1000;
  }

  const d = new Date(ms);
  if (isNaN(d.getTime())) return '--';

  const month = MONTH_NAMES[d.getUTCMonth()];
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');

  return `${month} ${day}, ${hours}:${minutes}:${seconds}`;
}

/**
 * Format duration (e.g. bond time: migrated - created) in human-readable duration format (e.g. "12m 35s", "1h 20m 45s", "45s")
 */
export function formatBondDuration(durationMs: number): {
  formatted: string;
  readable: string;
  speed: 'FAST' | 'ORGANIC' | 'SLOW';
} {
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  let formatted = '';
  if (days > 0) {
    formatted = `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    formatted = `${hours}h ${minutes}m ${seconds}s`;
  } else if (minutes > 0) {
    formatted = `${minutes}m ${seconds}s`;
  } else {
    formatted = `${seconds}s`;
  }

  const readable = formatted;

  let speed: 'FAST' | 'ORGANIC' | 'SLOW' = 'ORGANIC';
  if (totalSeconds < 900) { // < 15 mins
    speed = 'FAST';
  } else if (totalSeconds > 7200) { // > 2 hours
    speed = 'SLOW';
  }

  return { formatted, readable, speed };
}

/**
 * Truncate address for UI
 */
export function truncateAddress(addr: string | undefined | null, start = 4, end = 4): string {
  if (!addr) return '';
  if (addr.length <= start + end) return addr;
  return `${addr.slice(0, start)}...${addr.slice(-end)}`;
}

/**
 * Resolve IPFS or fallback token image URL
 */
export function resolveImageUrl(url?: string | null, mint?: string): string {
  if (!url || url.trim() === '') {
    return mint
      ? `https://api.dicebear.com/7.x/identicon/svg?seed=${mint}`
      : 'https://api.dicebear.com/7.x/identicon/svg?seed=fallback';
  }
  if (url.startsWith('ipfs://')) {
    return url.replace('ipfs://', 'https://cf-ipfs.com/ipfs/');
  }
  return url;
}

