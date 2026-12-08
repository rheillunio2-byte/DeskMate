import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { resolve } from "node:path";

// The CSP is injected at build/serve time so development (React Refresh needs an inline script and a
// websocket) and production (strict) can differ without shipping dev allowances in the packaged app.
function contentSecurityPolicy(): Plugin {
  return {
    name: "deskmate-csp",
    transformIndexHtml(html, ctx) {
      const dev = Boolean(ctx.server);
      const policy = dev
        ? "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: deskmate-vrm:; connect-src 'self' ws://localhost:* http://localhost:* deskmate-vrm: blob: data:"
        : "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: deskmate-vrm:; font-src 'self'; connect-src 'self' deskmate-vrm: blob: data:; object-src 'none'; base-uri 'none'; form-action 'none'";
      return html.replace("<title>", `<meta http-equiv="Content-Security-Policy" content="${policy}" />\n    <title>`);
    }
  };
}

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "src/main/index.ts") }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "src/preload/index.ts") }
      }
    }
  },
  renderer: {
    resolve: { alias: { "@": resolve(__dirname, "src/renderer/src") } },
    plugins: [react(), contentSecurityPolicy()],
    root: resolve(__dirname, "src/renderer"),
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, "src/renderer/index.html") }
      }
    }
  }
});
