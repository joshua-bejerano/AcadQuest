import { defineConfig } from "vite";
import { resolvePage } from "./src/routes/routes.ts";
import { builtEntry, renderDocument } from "./document.ts";
import {readFileSync} from "node:fs";
import { resolve } from "node:path";
const brandAssets={
 "brand/logo-light.png":resolve(import.meta.dirname,"../mobile/assets/brand/logo-light.png"),
 "brand/icon.png":resolve(import.meta.dirname,"../mobile/assets/icon.png"),
 "brand/icon-dark.png":resolve(import.meta.dirname,"../mobile/assets/icon-dark.png")
};
export default defineConfig({
  appType: "mpa",
  resolve: { dedupe: ["react", "react-dom"] },
  // Prebundle React and its consumers together before serving the first document.
  optimizeDeps: {
    include: [
      "react",
      "react-dom/client",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "lucide-react",
      "qrcode.react",
      "recharts",
    ],
  },
  plugins: [
    {
      name: "cogni-documents",
      generateBundle(){
       for(const [fileName,file] of Object.entries(brandAssets))this.emitFile({type:"asset",fileName,source:readFileSync(file)});
      },
      configureServer(server) {
        for(const [name,file] of Object.entries(brandAssets))server.middlewares.use("/"+name,(_req,res)=>{res.setHeader("Content-Type","image/png");res.end(readFileSync(file))});

        server.middlewares.use(async (req, res, next) => {
          const url = new URL(req.url || "/", "http://localhost");
          const route = resolvePage(url.pathname);
          if (!route) return next();
          try {
            const html = await server.transformIndexHtml(
              url.pathname,
              renderDocument(route.page),
            );
            res.writeHead(200, {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "no-store",
            });
            res.end(html);
          } catch (error) {
            next(error);
          }
        });
      },
      configurePreviewServer(server) {
        const entry = builtEntry(
          resolve(server.config.root, server.config.build.outDir),
        );
        server.middlewares.use((req, res, next) => {
          const route = resolvePage(
            new URL(req.url || "/", "http://localhost").pathname,
          );
          if (!route) return next();
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end(renderDocument(route.page, entry));
        });
      },
    },
  ],
  build: {
    manifest: true,
    rollupOptions: { input: resolve(import.meta.dirname, "src/main.tsx") },
  },
});
