import React, { useState } from 'react';
import {
  Zap,
  Lock,
  ArrowRight,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import {
  SolanaWalletType,
  isWalletInstalled,
  isMobileDevice
} from '../utils/solana-wallet';
import { AuthStep } from '../hooks/useWalletAuth';

interface WalletGateModalProps {
  onSignIn: (walletType: SolanaWalletType) => Promise<boolean>;
  isLoading: boolean;
  step: AuthStep;
  error: string | null;
  onClearError: () => void;
}

// Brand SVG Icons
const PhantomIcon = () => (
  <svg viewBox="0 0 128 128" className="h-6 w-6">
    <circle cx="64" cy="64" r="64" fill="#AB9FF2" />
    <path
      d="M110.5 64c0 20.7-16.8 37.5-37.5 37.5H41c-2.8 0-5-2.2-5-5V44c0-20.7 16.8-37.5 37.5-37.5h5c20.7 0 37.5 16.8 37.5 37.5v20z"
      fill="#4E44CE"
    />
    <circle cx="58" cy="46" r="6" fill="#fff" />
    <circle cx="82" cy="46" r="6" fill="#fff" />
    <path
      d="M48 83c0-3.3 2.7-6 6-6h20c3.3 0 6 2.7 6 6s-2.7 6-6 6H54c-3.3 0-6-2.7-6-6z"
      fill="#fff"
    />
  </svg>
);

const SolflareIcon = () => (
  <svg viewBox="0 0 100 100" className="h-6 w-6">
    <circle cx="50" cy="50" r="50" fill="#FC8C04" />
    <path
      d="M50 20L75 50L50 80L25 50Z"
      fill="#FFF"
    />
    <circle cx="50" cy="50" r="14" fill="#181724" />
  </svg>
);

const BackpackIcon = () => (
  <svg viewBox="0 0 100 100" className="h-6 w-6">
    <rect width="100" height="100" rx="24" fill="#E33E38" />
    <path
      d="M32 32h36v42a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V32z"
      fill="#fff"
    />
    <rect x="42" y="20" width="16" height="12" rx="4" fill="#fff" />
  </svg>
);

const BraveIcon = () => (
  <svg viewBox="0 0 32 32" className="h-6 w-6">
    <rect width="32" height="32" rx="7" fill="#FB542B" />
    <path
      d="M22.8 11.2l-3.4-2.4a1.2 1.2 0 0 0-.7-.2h-5.4c-.3 0-.5.1-.7.2l-3.4 2.4c-.6.4-.8 1.1-.6 1.7l1.5 5.2c.4 1.3 1.5 2.2 2.9 2.4l1.5.3c.7.1 1.5.1 2.2 0l1.5-.3c1.4-.2 2.5-1.1 2.9-2.4l1.5-5.2c.2-.6 0-1.3-.6-1.7z"
      fill="#fff"
    />
    <path
      d="M16 13.8l-2.6 1.8.7 2.4 1.9 1.4 1.9-1.4.7-2.4L16 13.8z"
      fill="#FB542B"
    />
  </svg>
);

export const WalletGateModal: React.FC<WalletGateModalProps> = ({
  onSignIn,
  isLoading,
  step,
  error,
  onClearError
}) => {
  const [, setSelectedWallet] = useState<SolanaWalletType>('auto');
  const isMobile = isMobileDevice();

  const handleConnect = async (type: SolanaWalletType) => {
    setSelectedWallet(type);
    await onSignIn(type);
  };

  const getStepMessage = () => {
    switch (step) {
      case 'connecting':
        return isMobile
          ? 'Switching to Phantom app for approval...'
          : 'Connecting to Solana wallet...';
      case 'signing':
        return 'Please approve the SIWS sign-in request in Phantom...';
      case 'verifying':
        return 'Verifying Ed25519 cryptographic signature on server...';
      case 'success':
        return 'Signature verified! Access granted.';
      default:
        return 'Connecting...';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl animate-fade-in font-mono select-none overflow-y-auto">
      
      {/* Background glow ambiance */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 h-96 w-96 rounded-full bg-pump-green/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 translate-y-1/2 h-80 w-80 rounded-full bg-solana-purple/15 blur-[100px] pointer-events-none" />

      {/* Main Gate Card */}
      <div className="relative w-full max-w-md rounded-3xl border border-[#232630] bg-[#11131c]/95 p-6 sm:p-8 shadow-2xl overflow-hidden backdrop-blur-2xl my-auto">
        
        {/* Top Header */}
        <div className="flex items-center justify-center border-b border-[#1f2230] pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-solana-purple via-pump-green to-solana-cyan p-[1.5px] shadow-neon-green">
              <div className="flex h-full w-full items-center justify-center rounded-[10px] bg-[#11131c]">
                <Zap className="h-4 w-4 text-pump-green" fill="#00FFA3" />
              </div>
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-wider text-white">
                TRENCH<span className="text-pump-green">ZAP</span>
              </h2>
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="text-center mb-6">
          <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
            Sign In with Solana
          </h3>
          <p className="text-[11px] text-neutral-400 mt-1 font-sans">
            Connect your Solana wallet to unlock live memecoin intelligence.
          </p>
        </div>

        {/* Loading / In-Flight Status Overlay */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-pump-green/30 bg-pump-green/5 p-6 text-center space-y-4 my-2">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-[#11131c] border border-pump-green shadow-neon-green">
              <RefreshCw className="h-7 w-7 text-pump-green animate-spin" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-white tracking-wide">
                {getStepMessage()}
              </h4>
              <p className="text-[11px] text-neutral-400 font-sans">
                {isMobile
                  ? 'Approve the sign-in in Phantom. You will return automatically to Chrome.'
                  : 'Check your wallet pop-up window to approve the sign-in request.'}
              </p>
            </div>
          </div>
        ) : (
          /* Wallet Selector List */
          <div className="space-y-2.5 mb-6">
            
            {/* 1. Phantom */}
            <button
              onClick={() => handleConnect('phantom')}
              className="group flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-[#171926] hover:bg-[#1f2233] hover:border-[#AB9FF2]/50 p-3.5 transition-all shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <PhantomIcon />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-white">Phantom</span>
                    {isWalletInstalled('phantom') && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                        DETECTED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-300 font-sans">
                    {isMobile ? 'Connect with Phantom Mobile app' : 'Popular Solana browser extension'}
                  </span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </button>

            {/* 2. Solflare */}
            <button
              onClick={() => handleConnect('solflare')}
              className="group flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-[#171926] hover:bg-[#1f2233] hover:border-[#FC8C04]/50 p-3.5 transition-all shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <SolflareIcon />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-white">Solflare</span>
                    {isWalletInstalled('solflare') && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                        DETECTED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-300 font-sans">Native Solana Web3 wallet</span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </button>

            {/* 3. Backpack */}
            <button
              onClick={() => handleConnect('backpack')}
              className="group flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-[#171926] hover:bg-[#1f2233] hover:border-[#E33E38]/50 p-3.5 transition-all shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <BackpackIcon />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-white">Backpack</span>
                    {isWalletInstalled('backpack') && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                        DETECTED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-300 font-sans">xNFT &amp; Solana ecosystem wallet</span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </button>

            {/* 4. Brave Wallet */}
            <button
              onClick={() => handleConnect('brave')}
              className="group flex w-full items-center justify-between rounded-xl border border-neutral-800 bg-[#171926] hover:bg-[#1f2233] hover:border-[#FB542B]/50 p-3.5 transition-all shadow-md active:scale-[0.99]"
            >
              <div className="flex items-center gap-3">
                <BraveIcon />
                <div className="text-left">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold text-white">Brave Wallet</span>
                    {isWalletInstalled('brave') && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.2 text-[9px] font-bold text-emerald-400">
                        DETECTED
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-neutral-300 font-sans">Built-in Brave browser wallet</span>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </button>

            {/* 5. Generic / Auto-detect */}
            <button
              onClick={() => handleConnect('auto')}
              className="group flex w-full items-center justify-between rounded-xl border border-dashed border-neutral-700 bg-neutral-900/60 hover:bg-neutral-800 hover:border-pump-green p-3 transition-all"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-5 w-5 rounded-md bg-neutral-800 flex items-center justify-center text-pump-green">
                  <Lock className="h-3 w-3" />
                </div>
                <span className="text-[11px] font-bold text-neutral-300 group-hover:text-white">
                  Auto-Detect Installed Solana Wallet
                </span>
              </div>
              <ArrowRight className="h-3.5 w-3.5 text-neutral-500 group-hover:text-pump-green group-hover:translate-x-0.5 transition-all" />
            </button>

          </div>
        )}

        {/* Error Notification Alert */}
        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300 mb-4 animate-shake">
            <AlertCircle className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <span className="font-bold text-red-200 block">Sign-In Notice</span>
              <span className="text-[10px] text-red-300 font-sans leading-tight block mt-0.5">
                {error}
              </span>
            </div>
            <button
              onClick={onClearError}
              className="text-[10px] font-bold text-red-400 hover:text-white underline ml-auto flex-shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

      </div>

    </div>
  );
};
