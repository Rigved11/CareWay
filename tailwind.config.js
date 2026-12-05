/** CareWay design tokens: teal (primary), navy (ink/headings), white surfaces. Terracotta = alerts/replan only. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'Noto Sans Devanagari', 'system-ui', 'sans-serif'] },
      colors: {
        teal: { 50: '#EEF8F6', 100: '#D9F0EC', 200: '#B5E3DC', 500: '#2BA095', 600: '#14877E', 700: '#0F766E', 800: '#0D524B', 900: '#0B3B36' },
        navy: { 50: '#EEF2F8', 100: '#DCE5F2', 300: '#8FA6C8', 500: '#41608F', 700: '#17315C', 800: '#10264A', 900: '#0B1D3A' },
        terra: { 50: '#FEF3EE', 100: '#FBE6DC', 500: '#C4572B', 600: '#B04A22', 700: '#9C3F1C' },
        amberx: { 100: '#FCEFD0', 700: '#8A5A0F' },
        okay: { 100: '#DDF3E7', 500: '#1E8E5A', 700: '#13673F' },
        mist: '#F4F8F7', line: '#DCE7E4', ink: '#0B1D3A', muted: '#55697F',
      },
      boxShadow: { card: '0 1px 2px rgba(11,29,58,.05), 0 8px 24px -12px rgba(11,29,58,.12)', cta: '0 10px 20px -10px rgba(15,118,110,.75)', phone: '0 40px 80px -30px rgba(11,29,58,.5)' },
      keyframes: {
        rise: { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } },
        pulseRing: { '0%': { transform: 'scale(.6)', opacity: .7 }, '100%': { transform: 'scale(2.2)', opacity: 0 } },
        sheetUp: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        dash: { to: { strokeDashoffset: -24 } },
        blink: { '0%,100%': { opacity: 1 }, '50%': { opacity: .45 } },
      },
      animation: { rise: 'rise .35s ease-out both', pulseRing: 'pulseRing 1.8s ease-out infinite', sheetUp: 'sheetUp .28s ease-out both', fade: 'fade .25s ease-out both', dash: 'dash 1.2s linear infinite', blink: 'blink 1.2s ease-in-out infinite' },
    },
  },
  plugins: [],
}
