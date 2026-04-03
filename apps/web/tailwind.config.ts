import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#111827",
        mist: "#f8fafc",
        line: "#dbe4f0",
        accent: "#0f766e",
        sand: "#fff7ed",
      },
    },
  },
  plugins: [],
};

export default config;
