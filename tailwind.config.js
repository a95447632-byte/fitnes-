/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        /* ===== AKSENT — Zamonaviy Yashil (Emerald) tugmalar va ramkalar uchun ===== */
        brand: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
          950: '#022c22',
        },
        /* ===== Neytral — Sof Zinc oq-qora ===== */
        ink: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
          950: '#09090b',
        },
        /* Chuqur qora bloklar */
        coal: {
          800: '#18181b',
          900: '#111113',
          950: '#09090b',
        },
        accent: {
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
        },
        success: {
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#065f46',
          900: '#064e3b',
        },
        warning: {
          50: '#fafafa',
          100: '#f4f4f5',
          200: '#e4e4e7',
          300: '#d4d4d8',
          400: '#a1a1aa',
          500: '#71717a',
          600: '#52525b',
          700: '#3f3f46',
          800: '#27272a',
          900: '#18181b',
        },
        danger: {
          DEFAULT: '#dc2626',
          50: '#fef2f2',
          100: '#fee2e2',
          200: '#fecaca',
          300: '#fca5a5',
          400: '#f87171',
          500: '#ef4444',
          600: '#dc2626',
          700: '#b91c1c',
          800: '#991b1b',
          900: '#7f1d1d',
        },
        info: {
          50: '#eff6ff',
          100: '#dbeafe',
          200: '#bfdbfe',
          300: '#93c5fd',
          400: '#60a5fa',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
          800: '#1e40af',
          900: '#1e3a8a',
        },
        ok: '#059669',
        warn: '#d97706',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],
        '2sm': ['0.8125rem', { lineHeight: '1.25rem' }],
        '3xs': ['0.625rem', { lineHeight: '0.875rem' }],
        /* Zamonaviy KPI raqamlari */
        'stat': ['1.75rem', { lineHeight: '1.08', letterSpacing: '-0.025em' }],
        'stat-lg': ['2.25rem', { lineHeight: '1.05', letterSpacing: '-0.03em' }],
      },
      spacing: {
        '4.5': '1.125rem',
        '8.5': '2.125rem',
        '13': '3.25rem',
      },
      /* Yumshoq zamonaviy burchaklar */
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
        '3xl': '1.25rem',
        card: '1rem',
        control: '0.75rem',
      },
      backgroundImage: {
        'athletic-grid':
          'linear-gradient(to right, rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.05) 1px, transparent 1px)',
        'grid-slate':
          'linear-gradient(to right, rgba(113,113,122,.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(113,113,122,.08) 1px, transparent 1px)',
        'brand-fade': 'linear-gradient(135deg, #18181b 0%, #09090b 100%)',
        mesh: 'radial-gradient(at 18% 15%, rgba(255,255,255,.08) 0px, transparent 55%), radial-gradient(at 85% 18%, rgba(255,255,255,.04) 0px, transparent 52%)',
        'hero-glow':
          'radial-gradient(32rem 22rem at 12% -10%, rgba(255,255,255,.09), transparent 64%), radial-gradient(24rem 18rem at 96% 8%, rgba(255,255,255,.05), transparent 62%)',
        'hazard':
          'linear-gradient(90deg, #18181b 0%, #52525b 50%, #18181b 100%)',
        'hazard-thin':
          'linear-gradient(90deg, rgba(24,24,27,.8) 0%, rgba(82,82,91,.8) 100%)',
        sweep: 'linear-gradient(105deg, transparent 40%, rgba(255,255,255,.5) 50%, transparent 60%)',
      },
      backgroundSize: {
        grid: '32px 32px',
      },
      boxShadow: {
        /* Yumshoq monoxrom SaaS soyalari */
        card: '0 1px 2px 0 rgba(9,9,11,.04), 0 4px 14px -4px rgba(9,9,11,.05)',
        'card-hover': '0 4px 12px -2px rgba(9,9,11,.07), 0 12px 28px -8px rgba(9,9,11,.10)',
        soft: '0 1px 3px 0 rgba(9,9,11,.06)',
        lift: '0 8px 24px -6px rgba(9,9,11,.14), 0 2px 6px -1px rgba(9,9,11,.06)',
        pop: '0 24px 48px -12px rgba(0,0,0,.32), 0 8px 18px -6px rgba(0,0,0,.16)',
        hard: '0 4px 14px -3px rgba(16,185,129,.35)',
        'hard-accent': '0 6px 20px -4px rgba(16,185,129,.40)',
        glow: '0 0 0 1px rgba(16,185,129,.30), 0 8px 24px -6px rgba(16,185,129,.28)',
        inset: 'inset 0 1px 0 0 rgba(255,255,255,.08)',
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'zoom-in': {
          '0%': { opacity: '0', transform: 'scale(.98) translateY(4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(100%)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(24,24,27,.35)' },
          '70%': { boxShadow: '0 0 0 14px rgba(24,24,27,0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(24,24,27,0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'count-pop': {
          '0%': { transform: 'scale(1)' },
          '40%': { transform: 'scale(1.06)' },
          '100%': { transform: 'scale(1)' },
        },
        'scan-line': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '20%': { opacity: '1' },
          '80%': { opacity: '1' },
          '100%': { transform: 'translateY(600%)', opacity: '0' },
        },
      },
      animation: {
        'fade-in': 'fade-in .2s cubic-bezier(.2,.8,.2,1)',
        'zoom-in': 'zoom-in .18s cubic-bezier(.2,.8,.2,1)',
        'slide-up': 'slide-up .26s cubic-bezier(.2,.8,.2,1)',
        'pulse-ring': 'pulse-ring 1.8s ease-out infinite',
        'count-pop': 'count-pop .28s ease-out',
        'scan-line': 'scan-line 2.4s cubic-bezier(.4,0,.2,1) infinite',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(.2,.8,.2,1)',
      },
      screens: {
        xs: '420px',
      },
    },
  },
  plugins: [],
}
