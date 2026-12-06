// Give browsers the same visible hero before loading React. Head metadata stays intact.
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The shared repository also supports an Updro build.
if (process.env.SITE_HOST === 'updro') process.exit(0);

const server = await createServer({ configFile: false, appType: 'custom', server: { middlewareMode: true }, esbuild: { jsx: 'transform' }, optimizeDeps: { noDiscovery: true, entries: [] } });
try {
  const { HomeFacts, HomeHero, HomeSteps } = await server.ssrLoadModule('/src/components/HomeHero.tsx');
  for (const [lang, file] of [['sv', 'dist/index.html'], ['en', 'dist/en/index.html']]) {
    const html = await readFile(file, 'utf8');
    const hero = renderToStaticMarkup(React.createElement(HomeHero, { lang }));
    const facts = renderToStaticMarkup(React.createElement(HomeFacts, { lang }));
    const header = `<header><div class="home-header-row"><a class="home-brand" href="${lang === 'en' ? '/en' : '/'}">Cykelhjälpen</a><a class="home-button" href="${lang === 'en' ? '/en/submit-request' : '/skicka-arende'}">${lang === 'en' ? 'Get quotes' : 'Få prisförslag'}</a></div></header>`;
    const next = renderToStaticMarkup(React.createElement(HomeSteps, { lang }));
    // Retain the existing crawlable below-fold content, links and metadata.
    const oldBody = html.match(/<div id="root">([\s\S]*?)<\/div>\s*(?=<noscript|<\/body)/)?.[1] ?? '';
    const retained = oldBody.replace(/<h1[\s\S]*?<\/h1>/, '').replace(/<main\b/g, '<div').replace(/<\/main>/g, '</div>');
    const body = `<div class="home-page home-cycle">${facts}${header}<main id="home-main">${hero}${next}<div class="home-container home-section">${retained}</div></main></div>`;
    const result = html.replace(/<div id="root">[\s\S]*?<\/div>\s*(?=<noscript|<\/body)/, `<div id="root">${body}</div>\n`);
    if (result === html) throw new Error(`Homepage root not found: ${file}`);
    if (result.match(/<head>[\s\S]*?<\/head>/)?.[0] !== html.match(/<head>[\s\S]*?<\/head>/)?.[0]) throw new Error('Homepage head changed during visual prerender');
    const criticalCss = await readFile('src/home-design.css', 'utf8');
    // Only this homepage defers app-wide CSS. Its exact visual CSS is already inline.
    const visualPreloads = '<link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-latin.woff2" crossorigin>';
    const firstPaint = result.replace(/<meta name="viewport"[^>]*>/, tag => tag + visualPreloads).replace(/<link\b([^>]*rel="stylesheet"[^>]*)>/g, '<link $1 media="print" onload="this.media=\'all\'">')
      .replace('</head>', `<style data-home-critical>${criticalCss}</style></head>`);
    await writeFile(file, firstPaint);
  }
  console.log('Homepage hero: server HTML matches the React component; SEO head preserved.');
} finally { await server.close(); }
