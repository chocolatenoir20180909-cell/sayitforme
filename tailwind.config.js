/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Single source of truth for the warm oat paper background (#FAF8F5),
        // mirrored as --paper in src/index.css and the static splash in index.html.
        paper: '#FAF8F5',
        ink: '#0F172A',
        muted: '#475569',
        mustard: '#FACC15',
        caramel: '#EA580C',
        caramelDeep: '#C2410C',
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', '"SF Pro Text"', 'sans-serif'],
      },
      boxShadow: {
        brutal: '3px 3px 0px #0F172A',
        'brutal-sm': '2px 2px 0px #0F172A',
        'brutal-lg': '5px 5px 0px #0F172A',
      }
    },
  },
  plugins: [],
}
