import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { pulse: { 50: "#eff8ff", 100: "#dbeeff", 500: "#1687d9", 600: "#0c70bc", 700: "#105b97", 950: "#071b31" } }, boxShadow: { soft: "0 18px 50px rgba(21, 53, 87, .08)" } } },
  plugins: []
};
export default config;
