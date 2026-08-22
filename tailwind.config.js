/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        trench: {
          bg: '#08090D',
          panel: '#0F111A',
          card: '#131622',
          cardHover: '#181C2B',
          border: '#1F2437',
          borderHighlight: '#2E3550',
          muted: '#64748B',
          text: '#F1F5F9',
        },
        pump: {
          green: '#00FFA3',
          greenDim: '#00B875',
          greenGlow: 'rgba(0, 255, 163, 0.25)',
          red: '#FF3B69',
          redGlow: 'rgba(255, 59, 105, 0.25)',
        },
        solana: {
          purple: '#9945FF',
          cyan: '#03E1FF',
          gradientStart: '#9945FF',
          gradientEnd: '#00FFA3',
        },
        cluster: {
          warning: '#F59E0B',
          alert: '#EF4444',
          safe: '#10B981',
          time: '#3B82F6',
          wallet: '#8B5CF6'
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Roboto Mono', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'Outfit', 'system-ui', 'sans-serif'],
      },
      animation: {
        'pulse-fast': 'pulse 1.2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'radar-sweep': 'radar 3s linear infinite',
        'glow-pulse': 'glowPulse 2s ease-in-out infinite',
      },
      keyframes: {
        radar: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        glowPulse: {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.9' },
        }
      },
      boxShadow: {
        'neon-green': '0 0 20px -3px rgba(0, 255, 163, 0.35)',
        'neon-purple': '0 0 20px -3px rgba(153, 69, 255, 0.35)',
        'neon-cyan': '0 0 20px -3px rgba(3, 225, 255, 0.35)',
        'card-inner': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
      }
    },
  },
  plugins: [],
}
