/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./features/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#C3F400",
        background: "#101415",
        surface: "#1D2022",
        card: "#1D2022",
        text: "#E0E3E5",
        textSecondary: "#C4C9AC",
        textMuted: "#8E9379",
        border: "#2D3032",
        danger: "#FFB4AB",
        success: "#34D399",
        warning: "#FBBF24",
        info: "#67E8F9"
      }
    },
  },
  plugins: [],
}
