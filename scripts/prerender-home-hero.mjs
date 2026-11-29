// Give browsers the same visible hero before loading React. Head metadata stays intact.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const server = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true }, esbuild: { jsx: 'transform' }, optimizeDeps: { noDiscovery: true, entries: [] } });
try {
  const { HomeHero, HomeSteps } = await server.ssrLoadModule('/src/components/HomeHero.tsx');
  for (const [lang, file] of [['sv', 'dist/index.html'], ['en', 'dist/en/index.html']]) {
    let html;
    try { html = await readFile(file, 'utf8'); } catch { continue; }
    const hero = renderToStaticMarkup(React.createElement(HomeHero, { lang }));
    const header = `<header class="home-header" style="height:73px"><div class="home-container home-header-row"><a class="home-brand" href="${lang === 'en' ? '/en' : '/'}">Cykelhjälpen</a></div></header>`;
    const next = renderToStaticMarkup(React.createElement(HomeSteps, { lang }));
    // Retain the existing crawlable below-fold content, links and metadata.
    const oldBody = html.match(/<div id="root">([\s\S]*?)<\/div>\s*(?=<noscript|<\/body)/)?.[1] ?? '';
    const retained = oldBody.replace(/<h1[\s\S]*?<\/h1>/, '').replace(/<main\b/g, '<div').replace(/<\/main>/g, '</div>');
    const body = `<div class="home-page home-cycle">${header}<main id="home-main">${hero}${next}<div class="home-container" style="font-family:Geist,sans-serif">${retained}</div></main></div>`;
    const result = html.replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<noscript|<\/body)/, `<div id="root">${body}</div>\n`);
    if (result === html) throw new Error(`Homepage root not found: ${file}`);
    if (result.match(/<head>[\s\S]*?<\/head>/)?.[0] !== html.match(/<head>[\s\S]*?<\/head>/)?.[0]) throw new Error('Homepage head changed during visual prerender');
    const criticalCss = await readFile('src/home-design.css', 'utf8');
    // Only this homepage defers app-wide CSS. Its exact visual CSS is already inline.
    const visualPreloads = '<link rel="preload" as="image" href="/images/home/hero-960.avif" imagesrcset="/images/home/hero-640.avif 640w, /images/home/hero-960.avif 960w, /images/home/hero-1600.avif 1600w, /images/home/hero-1920.avif 1920w" imagesizes="100vw" fetchpriority="high">' + [400, 500, 600].map(weight => `<link rel="preload" as="font" type="font/woff2" href="/fonts/geist-${weight}.woff2" crossorigin>`).join('');
    const firstPaint = result.replace(/<meta name="viewport"[^>]*>/, tag => tag + visualPreloads).replace(/<link\b([^>]*rel="stylesheet"[^>]*)>/g, '<link $1 media="print" onload="this.media=\'all\'">')
      .replace('</head>', `<style data-home-critical>${criticalCss}</style></head>`);
    await writeFile(file, firstPaint);
  }
  console.log('Homepage hero: server HTML matches the React component; SEO head preserved.');
} finally { await server.close(); }
