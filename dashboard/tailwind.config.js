/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Warm dark-gray palette, similar to Claude's dark theme
        bg: {
          base:   "#262624",   // page background — warm dark gray, not black
          panel:  "#30302e",   // cards
          subtle: "#3a3937",   // hover / inset
        },
        line: {
          subtle: "#3d3c3a",
          strong: "#4a4946",
        },
        ink: {
          primary: "#f0eee9",  // warm off-white
          dim:     "#b8b5af",
          faint:   "#8a8682",
          ghost:   "#5e5b56",
        },
        status: {
          declared: "#7eb6ff",
          active:   "#7ed8a3",
          blocked:  "#f5b86b",
          done:     "#6e6b67",
          conflict: "#ff7a8e",
          stale:    "#9a8a72",
        },
        // Per-developer accents
        dev: {
          alice: "#f5a3c7",
          bob:   "#9bb6ff",
          carol: "#c5e69d",
          dana:  "#ffd58a",
          unknown: "#9a9690",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        "glow-active": "0 0 0 1px rgba(126,216,163,0.35), 0 0 16px -8px rgba(126,216,163,0.4)",
      },
      keyframes: {
        "fade-in":    { "0%": { opacity: "0", transform: "translateY(4px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        "pulse-slow": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.5" } },
      },
      animation: {
        "fade-in":    "fade-in 220ms ease-out both",
        "pulse-slow": "pulse-slow 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
}
