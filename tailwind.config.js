/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}", "./features/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#4F46E5",
        background: "#F3F4F6",
        surface: "#FFFFFF",
        card: "#FFFFFF",
        text: "#111827",
        textSecondary: "#6B7280",
        textMuted: "#9CA3AF",
        border: "#E5E7EB",
        danger: "#EF4444",
        success: "#059669",
        warning: "#D97706",
        info: "#0891B2"
      }
    },
  },
  plugins: [],
}
