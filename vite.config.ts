import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import type { Plugin } from "vite";
import {
  generateSectionSitemapXml,
  generateSitemapIndexXml,
  generateSitemapXml,
  getAllStaticSeoRoutes,
  getIndexableSeoRoutes,
  getNoindexSeoRoutes,
  renderAppShellHtml,
  renderNotFoundHtml,
  renderStaticHtml,
  SITEMAP_SECTIONS,
} from "./src/lib/seoStatic";
import { seoRouteManifestPlugin } from "./seoRouteManifestPlugin";

function seoBuildPlugin(host: 'cykelhjalpen' | 'updro'): Plugin {
  return {
    name: 'vite-plugin-updro-seo-build',
    transformIndexHtml(html) {
      const colors = host === 'cykelhjalpen'
        ? { light: '#f6f5f3', dark: '#151a17' }
        : { light: '#F7F1E3', dark: '#11181C' };
      const themeTags = Object.entries(colors).map(([scheme, color]) =>
        `<meta name="theme-color" data-scheme="${scheme}" content="${color}" media="(prefers-color-scheme: ${scheme})">`
      ).join('\n    ');
      return html.replace('<html lang="sv"', `<html lang="sv" data-site="${host}"`)
        .replace('<!-- site-theme-colors -->', themeTags);
    },
    configureServer(s) {
      s.middlewares.use(async (req, res, next) => {
        const url = req.url || '';
        const match = url.match(/^\/(sitemap(?:-[a-z]+)?|sitemap-index)\.xml(?:\?.*)?$/);
        if (!match) return next();
        try {
          const name = match[1];
          let xml: string | null = null;
          if (name === 'sitemap') xml = generateSitemapXml(host);
          else if (name === 'sitemap-index') xml = generateSitemapIndexXml(host);
          else xml = generateSectionSitemapXml(name.replace(/^sitemap-/, '') as any, host);
          if (!xml) {
            res.statusCode = 404;
            res.end('Not found');
            return;
          }
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(xml);
        } catch (e) {
          console.error('Sitemap generation error:', e);
          const origin = host === 'updro' ? 'https://updro.se' : 'https://cykelhjalpen.se';
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${origin}/</loc></url>\n</urlset>`);
        }
      });
    },
    async closeBundle() {
      const fs = await import('node:fs/promises');
      const distDir = path.resolve(process.cwd(), 'dist');

      const flat = generateSitemapXml(host);
      await fs.writeFile(path.join(distDir, 'sitemap.xml'), flat, 'utf8');

      const indexXml = generateSitemapIndexXml(host);
      await fs.writeFile(path.join(distDir, 'sitemap-index.xml'), indexXml, 'utf8');

      let sectionUrlCount = 0;
      for (const section of SITEMAP_SECTIONS) {
        const xml = generateSectionSitemapXml(section, host);
        if (!xml) continue;
        await fs.writeFile(path.join(distDir, `sitemap-${section}.xml`), xml, 'utf8');
        sectionUrlCount += (xml.match(/<url>/g) || []).length;
      }

      const flatCount = (flat.match(/<url>/g) || []).length;
      const noindexCount = getNoindexSeoRoutes(host).length;
      const routeCount = getIndexableSeoRoutes(host).length + noindexCount;
      console.log(`✅ SEO build [host=${host}]: sitemap generated for ${flatCount} indexable URLs, ${sectionUrlCount} section URLs, ${noindexCount} noindex programmatic URLs, ${routeCount} registered routes`);

      const indexHtmlPath = path.join(distDir, 'index.html');
      const template = await fs.readFile(indexHtmlPath, 'utf8');
      let prerenderedCount = 0;
      for (const route of getAllStaticSeoRoutes(host)) {
        const html = renderStaticHtml(template, route, host);
        if (route.path === '/') {
          await fs.writeFile(indexHtmlPath, html, 'utf8');
        } else {
          const outDir = path.join(distDir, route.path.replace(/^\//, ''));
          await fs.mkdir(outDir, { recursive: true });
          await fs.writeFile(path.join(outDir, 'index.html'), html, 'utf8');
        }
        prerenderedCount++;
      }
      console.log(`✅ Prerendered ${prerenderedCount} routes`);

      // SPA shell for dynamic/gated routes (vercel.json rewrites only those
      // prefixes here) and a real 404 page (Vercel serves dist/404.html with
      // status 404 for everything else — no more homepage soft-404s).
      await fs.writeFile(path.join(distDir, 'app.html'), renderAppShellHtml(template, host), 'utf8');
      await fs.writeFile(path.join(distDir, '404.html'), renderNotFoundHtml(template, host), 'utf8');
      console.log('✅ Wrote app.html (SPA shell) and 404.html (real 404 page)');
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteHost = (env.SITE_HOST === 'updro' ? 'updro' : 'cykelhjalpen') as 'cykelhjalpen' | 'updro';
  return {
    define: {
      __BUILD_TIMESTAMP__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')),
      __BUILD_REV__: JSON.stringify('react-chunk-fix-v2'),
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(env.VITE_SUPABASE_URL || 'https://xmwsumzujqdttphhzxyq.supabase.co'),
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': JSON.stringify(env.VITE_SUPABASE_PUBLISHABLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhtd3N1bXp1anFkdHRwaGh6eHlxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg2OTcwMjQsImV4cCI6MjA5NDI3MzAyNH0.wGMx4J4wOBmqZavjcWlXemanqQXALxxNdJSr_vc3lys'),
      'import.meta.env.VITE_SUPABASE_PROJECT_ID': JSON.stringify(env.VITE_SUPABASE_PROJECT_ID || 'xmwsumzujqdttphhzxyq'),
    },
    server: {
      host: "::",
      port: 8080,
      hmr: {
        overlay: false,
      },
    },
    build: {
      cssCodeSplit: true,
      sourcemap: false,
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks: {
            // The shared JSX runtime must be eager. Keeping it here lets animation code load on demand.
            'react-vendor': ['react', 'react/jsx-runtime', 'react-dom', 'react-router-dom'],
            'supabase': ['@supabase/supabase-js'],
            'motion': ['framer-motion'],
            'query': ['@tanstack/react-query'],
          },
        },
      },
    },
    plugins: [
      react(),
      seoBuildPlugin(siteHost),
      seoRouteManifestPlugin(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
