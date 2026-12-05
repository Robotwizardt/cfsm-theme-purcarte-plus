import dns from "dns";
import path from "path";
import { fileURLToPath } from "url";
import vue from "@vitejs/plugin-vue";
import { defineConfig, loadEnv } from "vite";

dns.setDefaultResultOrder("ipv4first");
import {
  buildBackgroundStyle,
  injectApiBase,
  injectTitle,
  parseCspOrigins,
  stripCspMeta,
} from "./src/utils/csp.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function escapeHtmlAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function cfsmStaticEnvPlugin(env) {
  return {
    name: "cfsm-static-env",
    transformIndexHtml(html) {
      let result = stripCspMeta(html);
      const apiBaseRaw = (process.env.API_BASE || env.API_BASE || "").trim();
      const title = (process.env.TITLE || env.TITLE || "").trim();
      const bgImage = (process.env.BACKGROUND_IMAGE || env.BACKGROUND_IMAGE || "").trim();
      const mobileBgImage = (
        process.env.BACKGROUND_IMAGE_MOBILE ||
        env.BACKGROUND_IMAGE_MOBILE ||
        ""
      ).trim();
      const cspApi = (process.env.CSP_API || env.CSP_API || "").trim();
      const cspStatic = (process.env.CSP_STATIC || env.CSP_STATIC || "").trim();

      const rawApiDomains = [
        ...parseCspOrigins(apiBaseRaw),
        ...parseCspOrigins(cspApi),
      ];

      result = injectTitle(result, title);
      result = injectApiBase(result, rawApiDomains);

      if (bgImage || mobileBgImage) {
        const bgStyle = buildBackgroundStyle(bgImage, mobileBgImage);
        if (bgStyle) {
          result = result.replace(/<\/head>/i, `  ${bgStyle}\n</head>`);
        }
      }

      if (cspApi || cspStatic) {
        const metaExtra = [];
        if (cspApi) {
          metaExtra.push(`<meta name="cspApi" content="${escapeHtmlAttr(cspApi)}" />`);
        }
        if (cspStatic) {
          metaExtra.push(`<meta name="cspStatic" content="${escapeHtmlAttr(cspStatic)}" />`);
        }
        result = result.replace(/<\/head>/i, `  ${metaExtra.join("\n  ")}\n</head>`);
      }

      return result;
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_API_TARGET || "https://cfsm.821891.xyz";
  const createProxy = (ws = false) => ({
    target,
    changeOrigin: true,
    secure: true,
    ws,
  });

  const proxy = {
    "/api": createProxy(true),
    "/flags": createProxy(false),
    "/os-icons": createProxy(false),
    "/files": createProxy(false),
    "/mikus": createProxy(false),
    "/admin/api": createProxy(false),
    "/theme": createProxy(false),
    "/update": createProxy(false),
    "/updateDatabase": createProxy(false),
    "/clearHistory": createProxy(false),
    "/__do": createProxy(false),
  };

  return {
    base: "./",
    plugins: [vue(), cfsmStaticEnvPlugin(env)],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src/frontend"),
      },
    },
    build: {
      assetsDir: "assets",
      outDir: "dist",
      emptyOutDir: true,
      rollupOptions: {
        output: {
          entryFileNames: "assets/[name]-[hash].js",
          chunkFileNames: "assets/[name]-[hash].js",
          assetFileNames: "assets/[name]-[hash].[ext]",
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
