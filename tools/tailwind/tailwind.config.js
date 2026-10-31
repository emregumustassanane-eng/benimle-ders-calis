// Static build of the app's Tailwind classes (replaces the runtime CDN).
// Rebuild after changing classes: cd tools/tailwind && npm install && npm run build
module.exports = {
  content: [
    '../../app/src/main/assets/index.html',
    '../../app/src/main/assets/js/*.js'
  ],
  theme: {
    extend: {
      colors: {
        warm: {
          50: '#F7F3EC', 100: '#EFE7D8', 200: '#E4D7C0', 300: '#D3BE9E',
          400: '#B89A72', 500: '#9C8257', 600: '#7E6843', 700: '#5C4C36',
          800: '#3D332A', 900: '#2A2420', 950: '#1C1712'
        },
        terracotta: {
          200: '#EBC4A8', 300: '#DDA986', 400: '#D08C5E', 500: '#C2703D',
          600: '#A85F30', 700: '#854A26', 950: '#3A1F12'
        },
        sage: {
          200: '#D7E0CC', 300: '#BFD0AC', 400: '#9AB683', 500: '#7A9169',
          600: '#657A56', 700: '#51623F', 950: '#1C2416'
        },
        dusty: {
          200: '#EDD9D5', 300: '#E0BEB8', 400: '#D29D94', 500: '#C17B72',
          600: '#A8635A', 950: '#2E1512'
        }
      }
    }
  }
};
