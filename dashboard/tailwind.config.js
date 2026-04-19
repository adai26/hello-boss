/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Control room palette
        bg: {
          base: "#0a0a0f",      // near-black with hint of blue
          panel: "#13131a",     // cards, sidebars
          subtle: "#1c1c26",    // input backgrounds, hover
        },
        line: {
          subtle: "#22222e",
          strong: "#33333f",
        },
        ink: {
          primary: "#e5e5ea",
          dim: "#9a9aae",
          faint: "#5a5a6e",
        },
        // Status colors with high saturation for the "live" look
        status: {
          declared: "#00d4ff",  // cyan — just declared
          active:   "#22dd88",  // bright green — being worked on
          blocked:  "#ffaa22",  // amber — waiting
          done:     "#5a5a6e",  // muted gray — finished
          conflict: "#ff3366",  // hot magenta-red — conflict marker
          stale:    "#7a5a3a",  // dim amber — stale
        },
        // Per-developer accents (deterministic by name in code)
        dev: {
          alice: "#ff7eb6",
          bob:   "#82aaff",
          carol: "#c3e88d",
          dana:  "#ffcb6b",
          unknown: "#7a7a8c",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        "glow-conflict": "0 0 0 1px #ff3366, 0 0 16px -4px rgba(255,51,102,0.55)",
        "glow-active":   "0 0 0 1px #22dd88, 0 0 12px -6px rgba(34,221,136,0.5)",
        "glow-declared": "0 0 0 1px #00d4ff, 0 0 12px -6px rgba(0,212,255,0.45)",
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-slow": {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.5" },
        },
      },
      animation: {
        "fade-in": "fade-in 220ms ease-out both",
        "pulse-slow": "pulse-slow 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
}
