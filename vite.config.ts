import path from "path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeCssUrl(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, '\\"');
}

function cfsmStaticEnvPlugin(env: Record<string, string>): Plugin {
  return {
    name: "cfsm-static-env",
    transformIndexHtml(html) {
      let result = html;
      const apiBase = (process.env.API_BASE || env.API_BASE || "").trim();
      const title = (process.env.TITLE || env.TITLE || "").trim();
      const bgImage = (process.env.BACKGROUND_IMAGE || env.BACKGROUND_IMAGE || "").trim();
      const cspApi = (process.env.CSP_API || env.CSP_API || "").trim();
      const cspStatic = (process.env.CSP_STATIC || env.CSP_STATIC || "").trim();

      if (apiBase) {
        result = result.replace(
          /<\/head>/i,
          `  <meta name="apiBase" content="${escapeHtmlAttr(apiBase)}" />\n  </head>`
        );
      }
      if (title) {
        result = result.replace(
          /<title>.*?<\/title>/is,
          `<title>${escapeHtmlAttr(title)}</title>`
        );
      }
      if (bgImage) {
        const safeUrl = escapeCssUrl(bgImage);
        result = result.replace(
          /<\/head>/i,
          `  <style>body{background-image:url('${safeUrl}') !important;background-size:cover !important;background-attachment:fixed !important;background-position:center !important;background-repeat:no-repeat !important;}</style>\n  </head>`
        );
      }
      if (cspApi || cspStatic) {
        const metaExtra: string[] = [];
        if (cspApi) {
          metaExtra.push(`<meta name="cspApi" content="${escapeHtmlAttr(cspApi)}" />`);
        }
        if (cspStatic) {
          metaExtra.push(`<meta name="cspStatic" content="${escapeHtmlAttr(cspStatic)}" />`);
        }
        result = result.replace(/<\/head>/i, `  ${metaExtra.join("\n  ")}\n  </head>`);
      }
      return result;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_API_TARGET || "https://cfsm.821891.xyz";
  const proxy = {
    "/api": { target, changeOrigin: true, ws: true, secure: true },
    "/flags": { target, changeOrigin: true, secure: true },
    "/os-icons": { target, changeOrigin: true, secure: true },
    "/files": { target, changeOrigin: true, secure: true },
  };

  return {
    base: "./",
    plugins: [react(), tailwindcss(), cfsmStaticEnvPlugin(env)],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    build: {
      assetsDir: "assets",
      outDir: "dist",
      emptyOutDir: true,
      rollupOptions: {
        output: {
          chunkFileNames: "assets/chunk-[name]-[hash].js",
          entryFileNames: "assets/entry-[name]-[hash].js",
          manualChunks: {
            "react-vendor": ["react", "react-dom"],
            "globe-vendor": ["globe.gl"],
          },
        },
      },
    },
    server: {
      host: "0.0.0.0",
      proxy,
    },
    preview: {
      host: "0.0.0.0",
      proxy,
    },
  };
});
