/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        night: '#16090e', // səhifə fonu
        wine: {
          DEFAULT: '#3d1020',
          deep: '#250a13',
          soft: '#5a1a2e',
        },
        nar: {
          DEFAULT: '#e0304a', // nar qırmızısı — əsas vurğu
          dark: '#b51f37',
          light: '#ff6b7f',
        },
        maple: '#f1dcb5',
        walnut: '#7b4a2b',
        ivory: '#fbf3e4',
        ebony: '#1f1215',
      },
      fontFamily: {
        display: ['Unbounded', 'system-ui', 'sans-serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        board: '0 30px 60px -20px rgba(0,0,0,.7), 0 0 0 1px rgba(255,255,255,.04)',
        piece: '0 4px 0 rgba(0,0,0,.35), 0 8px 14px -4px rgba(0,0,0,.55)',
      },
      keyframes: {
        pop: {
          '0%': { transform: 'scale(.6)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        pulseRing: {
          '0%,100%': { boxShadow: '0 0 0 0 rgba(224,48,74,.55)' },
          '50%': { boxShadow: '0 0 0 6px rgba(224,48,74,0)' },
        },
        rise: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
      animation: {
        pop: 'pop .22s ease-out both',
        pulseRing: 'pulseRing 1.4s ease-in-out infinite',
        rise: 'rise .35s ease-out both',
      },
    },
  },
  plugins: [],
};
