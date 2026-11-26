/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0b1019",
          900: "#101622",
          850: "#151c29",
          800: "#192130",
          750: "#1f2839",
          700: "#283347",
        },
        gold: {
          300: "#fae08c",
          400: "#f5c852",
          500: "#e4ad2d",
          600: "#c48b1a",
          700: "#8f6519",
        },
      },
      boxShadow: {
        goldGlow: "0 0 0 1px rgba(245, 200, 82, 0.55), 0 0 16px rgba(228, 173, 45, 0.16)",
        card: "0 4px 16px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.04)",
        goldBtn: "0 2px 10px rgba(228, 173, 45, 0.28), inset 0 1px 0 rgba(255, 245, 204, 0.45)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI",
          "-apple-system",
          "BlinkMacSystemFont",
          "Roboto",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};
