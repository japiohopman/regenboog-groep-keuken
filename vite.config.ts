import { cloudflare } from "@cloudflare/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  const pagesBuild = mode === "pages";

  return {
    base: pagesBuild ? "/regenboog-groep-keuken/" : "/",
    plugins: [
      react(),
      ...(pagesBuild ? [] : [cloudflare()]),
    ],
  };
});
