import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import https from "node:https";
import http from "node:http";

export default defineConfig({
  vite: {
    plugins: [
      {
        name: "dynamic-pdf-proxy",
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            if (req.url && req.url.startsWith("/api/proxy-pdf")) {
              try {
                const urlObj = new URL(req.url, "http://localhost");
                const targetUrl = urlObj.searchParams.get("url");
                if (!targetUrl) {
                  res.statusCode = 400;
                  res.end("Missing url parameter");
                  return;
                }

                console.log(`[Proxy] Fetching: ${targetUrl}`);
                const parsedTarget = new URL(targetUrl);
                const client = parsedTarget.protocol === "https:" ? https : http;

                const headers: Record<string, string> = {
                  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
                };

                const proxyReq = client.get(targetUrl, { headers }, (proxyRes) => {
                  res.statusCode = proxyRes.statusCode || 200;
                  if (proxyRes.headers["content-type"]) {
                    res.setHeader("Content-Type", proxyRes.headers["content-type"]);
                  } else {
                    res.setHeader("Content-Type", "application/pdf");
                  }
                  // Set CORS headers
                  res.setHeader("Access-Control-Allow-Origin", "*");
                  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
                  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
                  proxyRes.pipe(res);
                });

                proxyReq.on("error", (err) => {
                  console.error("[Proxy] Request error:", err);
                  res.statusCode = 500;
                  res.end(`Proxy error: ${err.message}`);
                });
              } catch (err: any) {
                console.error("[Proxy] Unexpected error:", err);
                res.statusCode = 500;
                res.end(`Unexpected proxy error: ${err.message}`);
              }
              return;
            }
            next();
          });
        }
      }
    ]
  }
});

