/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Color principal: guinda UNSA (Fase 2).
        // TODO: confirmar el código oficial con el equipo; la escala se armó alrededor de #8f1d42.
        // Contraste verificado (WCAG AA): blanco sobre 600 = 8.7:1, 700 sobre blanco = 10.4:1.
        // Es más oscuro y morado que el rojo "Lleno" del semáforo (#dc2626), así no se confunden.
        primary: {
          50: '#fcf3f5',
          100: '#f9e5ea',
          200: '#f2cbd5',
          300: '#e6a1b4',
          400: '#d36d8b',
          500: '#b8456a',
          600: '#8f1d42',
          700: '#7a1838',
          800: '#65152f',
          900: '#521328',
          950: '#300714',
        },
        // Heurística 4 (consistencia): los colores del semáforo son los mismos en toda la app.
        semaforo: {
          libre: '#16a34a',
          medio: '#d97706',
          lleno: '#dc2626',
          sindatos: '#6b7280',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      boxShadow: {
        suave: '0 1px 3px rgba(15, 23, 42, 0.06), 0 4px 12px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};
