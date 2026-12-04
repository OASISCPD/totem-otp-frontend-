/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core brand
        "brand-red": "rgb(var(--brand-red-rgb) / <alpha-value>)",
        "brand-red-bright": "rgb(var(--brand-red-bright-rgb) / <alpha-value>)",
        "success-green": "#10B981",
        "error-red": "#EF4444",

        // Text system
        "text-high": "#F8FAFC",
        "text-muted": "#9CA3AF",

        // Surface system
        "navy-950": "#050505",
        "navy-900": "#111111",
        "navy-800": "#2b2b2b",

        // Legacy utility (keep while migrating)
        "cyan-accent": "#22D3EE",
        "electric-blue": "#3b82f6",
      },
      fontFamily: {
        // Keep existing utility names but map to installed local fonts.
        "display": ["Gotham Bold", "Gotham Medium", "Segoe UI", "Arial", "sans-serif"],
        "body": ["Gotham Bold", "Gotham Medium", "Segoe UI", "Arial", "sans-serif"],
        "medium": ["Gotham Medium", "Gotham Bold", "Segoe UI", "Arial", "sans-serif"],
        "campaign": ["Bison Bold", "Gotham Bold", "Segoe UI", "Arial", "sans-serif"],
      },
      borderRadius: {
        "kiosk-card": "2rem",
        "kiosk-panel": "2.5rem",
        "kiosk-button": "1.6rem",
      },
      boxShadow: {
        "neo-dark":
          "18px 18px 36px rgba(0, 0, 0, 0.62), -10px -10px 24px rgba(255, 255, 255, 0.04), inset 2px 2px 1px rgba(255, 255, 255, 0.05), inset -3px -3px 2px rgba(0, 0, 0, 0.48)",
        "neo-light":
          "12px 12px 28px rgba(88, 75, 58, 0.16), -8px -8px 18px rgba(255, 255, 255, 0.52), inset 1px 1px 0 rgba(255, 255, 255, 0.6), inset -1px -1px 0 rgba(136, 113, 86, 0.14)",
        "neo-inset": "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -1px 0 rgba(0,0,0,0.22)",
      },
      transitionTimingFunction: {
        premium: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      },
      transitionDuration: {
        380: "380ms",
        520: "520ms",
      },
    },
  },
  plugins: [],
}
