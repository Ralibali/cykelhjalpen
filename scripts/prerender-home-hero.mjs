// Show the same hero and workshop search before React starts, on both homepages.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server.js';

if (process.env.SITE_HOST === 'updro') process.exit(0);

const server = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true },
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) } },
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, entries: [] },
});

try {
  const { HomeFacts, HomeHero, HomeSteps, HomeFaq } = await server.ssrLoadModule('/src/components/HomeHero.tsx');
  const { staticHomeFaqs } = await server.ssrLoadModule('/src/lib/seoStaticV5.ts');
  const { default: Logo } = await server.ssrLoadModule('/src/components/cykelhjalpen/CykelLogo.tsx');
  const { buttonVariants } = await server.ssrLoadModule('/src/components/ui/button.tsx');

  for (const [lang, file] of [['sv', 'dist/index.html'], ['en', 'dist/en/index.html']]) {
    const html = await readFile(file, 'utf8');
    const isEnglish = lang === 'en';
    const home = isEnglish ? '/en' : '/';
    const shop = isEnglish ? '/en/for-bike-shops' : '/for-cykelverkstader';
    const request = isEnglish ? '/en/submit-request' : '/skicka-arende';
    const logo = renderToStaticMarkup(React.createElement(StaticRouter, { basename: home, location: home }, React.createElement(Logo)));
    const header = `<header class="cykel-site-header sticky top-0 z-50 w-full"><div class="cykel-header-row flex items-center justify-between gap-2">
      ${logo}
      <nav class="hidden min-[1101px]:flex items-center gap-4 xl:gap-6 text-sm font-medium" aria-label="${isEnglish ? 'Main menu' : 'Huvudmeny'}">
        <a href="#stader">${isEnglish ? 'Cities' : 'Städer'}</a>
        <a href="#sa-fungerar-det">${isEnglish ? 'How it works' : 'Så fungerar det'}</a>
        <a href="#vanliga-fragor">${isEnglish ? 'Common questions' : 'Vanliga frågor'}</a>
        <a href="${shop}">${isEnglish ? 'For bike shops' : 'För verkstäder'}</a>
      </nav>
      <div class="flex items-center gap-2">
        <a class="${buttonVariants({ variant: 'outline', size: 'sm' })}" href="${isEnglish ? '/' : '/en'}" hreflang="${isEnglish ? 'sv' : 'en'}" lang="${isEnglish ? 'sv' : 'en'}">${isEnglish ? 'SV' : 'EN'}</a>
        <a class="${buttonVariants({ size: 'sm' })}" href="${request}">${isEnglish ? 'Get quotes' : 'Få prisförslag'}</a>
      </div></div></header>`;
    const facts = renderToStaticMarkup(React.createElement(HomeFacts, { lang }));
    const hero = renderToStaticMarkup(React.createElement(HomeHero, { lang }));
    const steps = renderToStaticMarkup(React.createElement(HomeSteps, { lang }));
    const faq = renderToStaticMarkup(React.createElement(HomeFaq, { lang, faqs: staticHomeFaqs(lang) }));
    const root = /<div id="root">([\s\S]*?)<\/div>\s*(?=<noscript|<\/body)/;
    const match = html.match(root);
    if (!match) throw new Error(`Homepage root not found: ${file}`);

    // Keep the existing crawlable guide links, explanatory text and metadata.
    const retained = match[1]
      .replace(/<nav>[\s\S]*?<\/nav>/, '')
      .replace(/<section><h2>(?:Vanliga frågor|Frequently asked questions)<\/h2>[\s\S]*?<\/section>/, '')
      .replace(/<h1[\s\S]*?<\/h1>/, '')
      .replace('<section><h2>' + (isEnglish ? 'Related pages' : 'Relaterade sidor'), '<section id="stader"><h2>' + (isEnglish ? 'Related pages' : 'Relaterade sidor'))
      .replace('<main ', '<div ').replace('</main>', '</div>');
    const body = `<div class="home-page home-cycle">${facts}${header}<main id="home-main">${hero}${steps}${retained}${faq}</main></div>`;
    const firstPaint = html.replace(root, () => `<div id="root">${body}</div>\n`)
      .replace(/<meta name="viewport"[^>]*>/, tag => tag + '\n    <link rel="preload" as="font" type="font/woff2" href="/fonts/dm-sans-latin.woff2" crossorigin>');
    await writeFile(file, firstPaint);
  }
  console.log('Prerendered both homepages with the shared hero, logo and site theme.');
} finally {
  await server.close();
}
