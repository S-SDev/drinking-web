/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      // Tokens extraídos del diseño en D:\Pencil\driking.pen (tema claro)
      colors: {
        bg: {
          primary: '#F5F4F1',   // fondo principal (cream)
          card: '#FFFFFF',      // tarjetas
          muted: '#EDECEA',     // secciones muted
        },
        border: {
          subtle: '#E5E4E1',
          strong: '#D1D0CD',
        },
        text: {
          primary: '#1A1918',   // casi negro
          secondary: '#6D6C6A', // gris medio
          tertiary: '#9C9B99',  // placeholders
          inactive: '#A8A7A5',
        },
        accent: {
          blue: '#2D7BC5',            // brand primario
          'blue-light': '#E3F0FB',    // hover/selected
          green: '#3D8A5A',           // success
          coral: '#D89575',
          gold: '#F59E0B',
          party: '#8B5CF6',
        },
        online: '#4CAF50',
      },
      fontFamily: {
        sans: ['Outfit', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(26, 25, 24, 0.04), 0 1px 3px rgba(26, 25, 24, 0.06)',
        'card-hover': '0 4px 12px rgba(26, 25, 24, 0.08)',
      },
      borderRadius: {
        xl2: '20px',
      },
    },
  },
  plugins: [],
};
