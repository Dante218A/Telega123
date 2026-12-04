import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base: "./" — відносні шляхи, щоб сайт працював і на GitHub Pages (/Telega123/), і локально
export default defineConfig({
  plugins: [react()],
  base: "./",
});
