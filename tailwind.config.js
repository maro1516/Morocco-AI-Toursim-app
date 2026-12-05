/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './hooks/**/*.{ts,tsx}',
    './services/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        ivoire: '#F6F3ED',
        // Deep gold: 5:1 against white, so white text on gold and gold text on white pass WCAG AA.
        gold: '#8C6A1C',
        // The original light gold, for decoration and for text on dark backgrounds only.
        'gold-soft': '#C8A25A',
        // Gold text on a pale gold tint (badges, chips): 6:1 against white.
        'gold-deep': '#7D5E17',
        cedar: '#0F4C3A',
        // MSJ-310: the one link colour (= gold-deep, 6:1 on white). Use the `.link` class.
        link: '#7D5E17',
        marrakech: '#C65B39',
      },
      fontFamily: {
        sans: ['"Open Sans Variable"', '"Open Sans"', 'sans-serif'],
        serif: ['"Playfair Display Variable"', '"Playfair Display"', 'serif'],
        script: ['"Great Vibes"', 'cursive'],
      },
    },
  },
  plugins: [],
};
