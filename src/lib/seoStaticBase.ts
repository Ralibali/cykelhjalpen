import { CYKEL_SEO_PAGES, buildCykelSeoPages } from './cykelSeoPages'
import { COMPARISON_PAGES } from './seoComparisons'
import { CYKEL_CITIES, cityLandingPath, getCykelCity } from './cykelCities'
import { cykelOgImagePath, cykelPageOgImage } from './cykelOg'
import { shouldNoindexPath } from './seoRobots'
import { EN } from '../locales/en'
import type { SiteHost } from './hostConfig'

/** English rendering of every generated local SEO page. */
const enT = (sv: string, vars?: Record<string, string | number>) => {
  const text = EN[sv] ?? sv
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text
}
const EN_CYKEL_SEO_PAGES = buildCykelSeoPages(enT)


export const SITE_URL = 'https://cykelhjalpen.se'
export const UPDRO_SITE_URL = 'https://updro.se'
export type SitemapSection = 'main'
export const SITEMAP_SECTIONS: SitemapSection[] = ['main']

export interface StaticSeoRoute {
  path: string
  title: string
  description: string
  h1: string
  priority: number
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly'
  lastmod?: string
  noindex?: boolean
  city?: string
  links?: { label: string; href: string }[]
  sections?: { h2: string; body: string }[]
  faq?: { q: string; a: string }[]
  ogImage?: string
  /** Language version of this URL. Defaults to Swedish. */
  lang?: 'sv' | 'en'
  /** Path of the same page in the other language (used for hreflang alternates). */
  altPath?: string
  /** Legacy/duplicate URL: canonical points at this live path instead of itself. */
  canonicalPath?: string
}

const today = () => new Date().toISOString().split('T')[0]
const siteUrlFor = (host: SiteHost) => (host === 'updro' ? UPDRO_SITE_URL : SITE_URL)
const absFor = (host: SiteHost, routePath: string) => `${siteUrlFor(host)}${routePath === '/' ? '/' : routePath}`
const clean = (value = '') => value.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
const trunc = (value: string, max = 155) => clean(value).length <= max ? clean(value) : `${clean(value).slice(0, max - 1).trim()}…`
const esc = (value = '') => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const imageFor = (host: SiteHost, image = '/og/default.jpg') => image.startsWith('http') ? image : `${siteUrlFor(host)}${image}`

const cityLinks = CYKEL_CITIES.map((city) => ({
  label: `Cykelverkstad i ${city.name}`,
  href: cityLandingPath(city.name),
}))

const cityLandingPaths = new Set(CYKEL_CITIES.map((city) => cityLandingPath(city.name)))

const cityRoutes = (): StaticSeoRoute[] => CYKEL_CITIES.map((city) => ({
  path: cityLandingPath(city.name),
  title: `Cykelverkstad ${city.name} – jämför lokala prisförslag`,
  description: `Hitta cykelverkstad i ${city.name}. Beskriv problemet gratis och jämför pris och tid från anslutna verkstäder utan konto.`,
  h1: `Cykelverkstad i ${city.name}`,
  city: city.name,
  priority: 0.95,
  changefreq: 'weekly',
  lastmod: today(),
  ogImage: cykelPageOgImage({ slug: `cykelverkstad-${city.slug}`, city: city.name }),
  sections: [
    {
      h2: `Lokal cykelhjälp i ${city.name}`,
      body: `Cykelhjälpen täcker bland annat ${city.areas}. Ange område eller postnummer så att verkstäderna kan bedöma avstånd och eventuell hämtning.`,
    },
    {
      h2: 'Vanliga cykeljobb',
      body: 'Anslutna verkstäder kan hjälpa till med punktering, däck, bromsar, växlar, kedja, hjul, service och elcykelproblem.',
    },
    {
      h2: 'Gratis och utan konto',
      body: 'Det kostar inget att skicka en förfrågan och du väljer själv om du vill gå vidare med något av svaren.',
    },
  ],
  links: [
    { label: `Skicka cykelärende i ${city.name}`, href: `/skicka-arende?stad=${encodeURIComponent(city.name)}` },
    ...cityLinks.filter((link) => link.href !== cityLandingPath(city.name)),
    { label: 'För cykelverkstäder', href: '/for-cykelverkstader' },
  ],
  faq: [
    { q: `Vad kostar det att skicka ett cykelärende i ${city.name}?`, a: 'Det är kostnadsfritt för cyklisten och det finns ingen köpplikt.' },
    { q: 'Behöver jag skapa konto?', a: 'Nej. Du skickar ärendet och får en personlig länk via e-post.' },
  ],
}))

const detailedCykelPages = CYKEL_SEO_PAGES.filter((page) => !cityLandingPaths.has(`/${page.slug}`))

const cykelIndexableRoutes = (): StaticSeoRoute[] => [
  {
    path: '/',
    title: 'Cykelhjälpen – jämför lokala cykelverkstäder',
    description: 'Beskriv felet på din cykel och jämför pris och tid från anslutna cykelverkstäder i Linköping, Norrköping, Uppsala eller Lund.',
    h1: 'Jämför lokala cykelverkstäder',
    priority: 1,
    changefreq: 'weekly',
    lastmod: today(),
    ogImage: '/og/hem.jpg',
    sections: [
      { h2: 'Så fungerar Cykelhjälpen', body: 'Välj stad, beskriv cykeln och problemet och jämför sedan svar från anslutna verkstäder i den valda staden.' },
      { h2: 'Gratis för dig som cyklist', body: 'Det kostar inget att skicka ett ärende och du behöver inte skapa konto. Du väljer själv om du vill gå vidare.' },
    ],
    links: [
      { label: 'Skicka cykelärende gratis', href: '/skicka-arende' },
      ...cityLinks,
      { label: 'För cykelverkstäder', href: '/for-cykelverkstader' },
    ],
  },
  {
    path: '/for-cykelverkstader',
    title: 'Få fler kunder till din cykelverkstad | Cykelhjälpen',
    description: 'Anslut din cykelverkstad i Linköping, Norrköping, Uppsala eller Lund. Ingen månadsavgift – ni betalar först när kunden väljer er offert.',
    h1: 'Få fler lokala kunder till din cykelverkstad',
    priority: 0.8,
    changefreq: 'monthly',
    lastmod: today(),
    ogImage: '/og/for-cykelverkstader.jpg',
    sections: [
      { h2: 'Lokala och granskade förfrågningar', body: 'Cykelhjälpen förmedlar cykelärenden från personer i den stad där verkstaden arbetar.' },
      { h2: 'Ingen månadsavgift', body: 'Registreringen är kostnadsfri. Det kostar inget att lämna offert – en leadavgift tas ut först när kunden väljer verkstadens offert.' },
      { h2: 'Ni behåller kundrelationen', body: 'När offerten skickats får kunden verkstadens kontaktuppgifter och fortsatt bokning sker direkt med verkstaden.' },
    ],
    links: [
      { label: 'Registrera verkstaden gratis', href: '/registrera/verkstad' },
      ...cityLinks,
    ],
    faq: [
      { q: 'Kostar det att registrera verkstaden?', a: 'Nej. Registreringen har ingen månadsavgift.' },
      { q: 'Måste vi svara på alla ärenden?', a: 'Nej. Verkstaden väljer själv vilka förfrågningar den vill svara på.' },
    ],
  },
  {
    path: '/skicka-arende',
    title: 'Skicka cykelärende gratis | Cykelhjälpen',
    description: 'Beskriv problemet på två minuter och jämför prisförslag från lokala cykelverkstäder. Gratis och utan konto.',
    h1: 'Skicka ditt cykelärende gratis',
    priority: 0.9,
    changefreq: 'monthly',
    lastmod: today(),
    sections: [
      { h2: 'Så går det till', body: 'Välj stad, beskriv cykeln och problemet och lämna dina kontaktuppgifter. Anslutna verkstäder svarar med pris och tid.' },
      { h2: 'Gratis och utan konto', body: 'Det kostar inget och du har ingen köpplikt. Du får en personlig länk till ärendet via e-post.' },
    ],
    links: [...cityLinks, { label: 'För cykelverkstäder', href: '/for-cykelverkstader' }],
    faq: [
      { q: 'Vad kostar det?', a: 'Det är gratis för dig som cyklist.' },
      { q: 'Hur många svar får jag?', a: 'Upp till tre verkstäder kan svara med pris och tid.' },
    ],
  },
  ...cykelUtilityRoutes(),
  ...cityRoutes(),
  ...detailedCykelPages.map<StaticSeoRoute>((page) => {
    const cityPath = cityLandingPath(page.city)
    return {
      path: `/${page.slug}`,
      title: page.title,
      description: trunc(page.description),
      h1: page.h1,
      city: page.city,
      priority: page.variant === 'price-stats' ? 0.9 : 0.78,
      changefreq: page.variant === 'price-stats' ? 'weekly' : 'monthly',
      lastmod: today(),
      noindex: page.noindex,
      sections: page.sections,
      faq: page.faq,
      ogImage: cykelPageOgImage(page),
      links: [
        { label: `Skicka cykelärende i ${page.city}`, href: `/skicka-arende?stad=${encodeURIComponent(page.city)}` },
        { label: `Cykelverkstad i ${page.city}`, href: cityPath },
        ...cityLinks.filter((link) => link.href !== cityPath),
      ],
    }
  }),
]

// ============ English versions of the commercially important pages ============
// Real, separately indexable URLs under /en/ — written for international students
// and newcomers. Key message: free, no account needed, compare up to three quotes.

const enCityLinks = CYKEL_CITIES.map((city) => ({
  label: `Bike repair in ${city.name}`,
  href: `/en/bike-repair-${city.slug}`,
}))

const englishRoutes = (): StaticSeoRoute[] => [
  {
    path: '/en',
    altPath: '/',
    lang: 'en',
    title: 'Bike repair in Sweden – compare local shops | Cykelhjälpen',
    description: 'Free and no account needed. Describe your bike problem and compare up to three quotes from local bike shops in Linköping, Norrköping, Uppsala and Lund.',
    h1: 'Compare local bike shops in Sweden',
    priority: 0.95,
    changefreq: 'weekly',
    lastmod: today(),
    ogImage: '/og/hem.jpg',
    sections: [
      { h2: 'How it works', body: 'Choose your city, describe your bike and the problem, and leave your contact details. Local bike shops reply with a price and how long the repair takes.' },
      { h2: 'Free, no account needed', body: 'Sending a request is free and you never have to accept a quote. You get a personal link to your request by email.' },
      { h2: 'Made for students and newcomers', body: 'You can write your request in English. The bike shop sees that you want the answer in English.' },
    ],
    links: [
      { label: 'Get free quotes', href: '/en/submit-request' },
      ...enCityLinks,
      { label: 'For bike shops', href: '/en/for-bike-shops' },
    ],
    faq: [
      { q: 'What does it cost?', a: 'It is free for you as a cyclist and there is no obligation to buy.' },
      { q: 'Do I need an account?', a: 'No. You send the request and get a personal link by email.' },
      { q: 'How many quotes do I get?', a: 'Up to 5 local bike shops can reply with a price and a time.' },
    ],
  },
  {
    path: '/en/submit-request',
    altPath: '/skicka-arende',
    lang: 'en',
    title: 'Get free bike repair quotes | Cykelhjälpen',
    description: 'Describe your bike problem in two minutes and compare up to three quotes from local bike shops in Sweden. Free, no account needed.',
    h1: 'Send your bike repair request for free',
    priority: 0.9,
    changefreq: 'monthly',
    lastmod: today(),
    sections: [
      { h2: 'Two minutes, no account', body: 'Tell us the type of bike, what is wrong and where you live. You do not need to create an account.' },
      { h2: 'Compare up to three quotes', body: 'Local bike shops in your city reply with a price and how long the repair takes. You choose if you want to go ahead.' },
      { h2: 'Answers in English', body: 'When you send the request in English, the bike shop sees that you expect an answer in English.' },
    ],
    links: [...enCityLinks, { label: 'For bike shops', href: '/en/for-bike-shops' }],
    faq: [
      { q: 'Is it really free?', a: 'Yes. Sending a request costs nothing and you never have to accept a quote.' },
      { q: 'What happens after I send it?', a: 'We review the request and send it to local bike shops. You get a personal link by email.' },
    ],
  },
  {
    path: '/en/for-bike-shops',
    altPath: '/for-cykelverkstader',
    lang: 'en',
    title: 'Get more customers to your bike shop | Cykelhjälpen',
    description: 'Join with your bike shop in Linköping, Norrköping, Uppsala or Lund. No monthly fee — quoting is free, and you only pay when the customer chooses you.',
    h1: 'Get more local customers to your bike shop',
    priority: 0.7,
    changefreq: 'monthly',
    lastmod: today(),
    ogImage: '/og/for-cykelverkstader.jpg',
    sections: [
      { h2: 'Local, reviewed requests', body: 'We send bike repair requests from people in the city where your shop works.' },
      { h2: 'No monthly fee', body: 'Registration is free. Quoting is free. You pay a lead fee only when the customer chooses your quote.' },
      { h2: 'You keep the customer', body: 'After you send a quote, the customer gets your contact details and books directly with you.' },
    ],
    links: [{ label: 'Register your bike shop for free', href: '/registrera/verkstad' }, ...enCityLinks],
    faq: [
      { q: 'Does it cost anything to register?', a: 'No. There is no monthly fee.' },
      { q: 'Do we have to answer every request?', a: 'No. You choose which requests you want to answer.' },
    ],
  },
  // Every local SEO page (city hubs, services and districts) in English.
  ...EN_CYKEL_SEO_PAGES.map<StaticSeoRoute>((page) => {
    const citySlug = getCykelCity(page.city).slug
    const cityHub = `/en/bike-repair-${citySlug}`
    return {
      path: `/en/${page.enSlug}`,
      altPath: `/${page.slug}`,
      lang: 'en' as const,
      title: page.title,
      description: trunc(page.description),
      h1: page.h1,
      city: page.city,
      noindex: page.noindex,
      priority: page.enSlug === `bike-repair-${citySlug}` ? 0.85 : page.variant === 'price-stats' ? 0.8 : 0.7,
      changefreq: page.variant === 'price-stats' ? 'weekly' as const : 'monthly' as const,
      lastmod: today(),
      sections: page.sections,
      faq: page.faq,
      ogImage: cykelPageOgImage(page),
      links: [
        { label: `Get free quotes in ${page.city}`, href: `/en/submit-request?stad=${citySlug}` },
        ...(`/en/${page.enSlug}` === cityHub ? [] : [{ label: `Bike repair in ${page.city}`, href: cityHub }]),
        ...enCityLinks.filter((link) => link.href !== cityHub && link.href !== `/en/${page.enSlug}`),
        { label: 'For bike shops', href: '/en/for-bike-shops' },
      ],
    }
  }),
]




const cykelUtilityRoutes = (): StaticSeoRoute[] => [
  {
    path: '/registrera/verkstad',
    title: 'Registrera cykelverkstad | Cykelhjälpen',
    description: 'Registrera din cykelverkstad i Linköping, Norrköping, Uppsala eller Lund. Ingen månadsavgift – ni lämnar offert gratis och betalar först när kunden väljer er.',
    h1: 'Anslut din verkstad',
    priority: 0.7,
    changefreq: 'monthly',
    lastmod: today(),
    ogImage: '/og/registrera-verkstad.jpg',
    links: [
      { label: 'För cykelverkstäder', href: '/for-cykelverkstader' },
      ...cityLinks,
    ],
  },
  {
    path: '/integritetspolicy',
    title: 'Integritetspolicy | Cykelhjälpen',
    description: 'Integritetspolicy för Cykelhjälpen.se. Så här hanterar Cykelhjälpen personuppgifter enligt GDPR.',
    h1: 'Integritetspolicy',
    priority: 0.3,
    changefreq: 'yearly',
    lastmod: today(),
  },
  {
    path: '/villkor',
    title: 'Allmänna villkor | Cykelhjälpen',
    description: 'Allmänna villkor för Cykelhjälpen.se — leadplattform för cykelreparation i Linköping, Norrköping, Uppsala och Lund.',
    h1: 'Allmänna villkor',
    priority: 0.3,
    changefreq: 'yearly',
    lastmod: today(),
  },
  {
    path: '/cookies',
    title: 'Cookiepolicy | Cykelhjälpen',
    description: 'Läs om hur Cykelhjälpen använder nödvändiga cookies, samtycke, Google Analytics och Google Ads.',
    h1: 'Cookiepolicy',
    priority: 0.3,
    changefreq: 'yearly',
    lastmod: today(),
  },
]

/**
 * V2 S4 directory shells (contract §2.4/§7.4). The /verkstader pages are
 * prerendered as NOINDEX placeholders: the G-D1 gate (min opted-in workshops +
 * admin directory_indexable + city state) is data-driven and resolved at
 * runtime, where the page's Helmet tag flips to index once the gate passes.
 * Shells stay noindex in the static build so a redeploy can never make a thin
 * directory indexable by accident. /verkstad/:slug profiles cannot be
 * enumerated at build time (slugs are assigned at opt-in) and are covered by
 * the robots-prefix default in seoRobots.ts instead.
 */
const cykelGatedDirectoryRoutes = (): StaticSeoRoute[] => [
  {
    path: '/verkstader',
    title: 'Cykelverkstäder anslutna till Cykelhjälpen',
    description: 'Se cykelverkstäder som är anslutna till Cykelhjälpen. Begär en kostnadsfri offert och jämför pris och tid utan konto.',
    h1: 'Cykelverkstäder',
    priority: 0.4,
    changefreq: 'weekly',
    lastmod: today(),
    noindex: true,
  },
  ...CYKEL_CITIES.map((city) => ({
    path: `/verkstader/${city.slug}`,
    title: `Cykelverkstäder i ${city.name} – anslutna till Cykelhjälpen`,
    description: `Se cykelverkstäder i ${city.name} som är anslutna till Cykelhjälpen. Begär en kostnadsfri offert och jämför pris och tid utan konto.`,
    h1: `Cykelverkstäder i ${city.name}`,
    city: city.name as string,
    priority: 0.4,
    changefreq: 'weekly' as const,
    lastmod: today(),
    noindex: true,
  })),
]

const CYKEL_NOINDEX_PATHS = [
  '/mitt-arende', '/offert', '/avregistrera', '/annons/verkstad',
  '/publicera', '/byraer', '/priser', '/om-oss', '/artiklar', '/verktyg', '/stader',
  '/jamfor', '/hitta-webbyra', '/hitta-seo-byra', '/hitta-digital-byra',
  '/redaktionell-policy', '/metod', '/landing', '/landing/byra', '/sitemap',
  '/logga-in', '/registrera', '/registrera/byra', '/aterstall-losenord', '/nytt-losenord',
  '/updro', '/partna-alternativ',
  '/webbutveckling', '/ehandel', '/digital-marknadsforing', '/grafisk-design',
  '/seo', '/app-utveckling', '/mjukvaruutveckling', '/google-ads', '/ux-ui-design', '/ai-utveckling',
]

const UPDRO_INDEXABLE_PATHS = [
  '/', '/publicera', '/byraer', '/priser', '/om-oss', '/artiklar', '/verktyg',
  '/stader', '/jamfor', '/hitta-webbyra', '/hitta-seo-byra', '/hitta-digital-byra',
  '/redaktionell-policy', '/metod', '/partna-alternativ',
  '/webbutveckling', '/ehandel', '/digital-marknadsforing', '/grafisk-design',
  '/seo', '/app-utveckling', '/mjukvaruutveckling', '/google-ads', '/ux-ui-design', '/ai-utveckling',
  '/integritetspolicy', '/villkor', '/cookies',
]

/**
 * Updro comparison pages (src/lib/seoComparisons.ts, linked from /jamfor).
 * The slugs are fully enumerable static content, so they belong to the
 * prerender set: each returns real HTML with its own title/description/h1 and
 * appears in the updro sitemap. Without this they 404 in production (no
 * rewrite prefix covers top-level slugs and the old catch-all is gone).
 * Section bodies stay client-rendered (they contain markdown tables); the
 * prerender ships head metadata + h1 + intro + FAQ/related links.
 */
const updroComparisonRoutes = (): StaticSeoRoute[] => COMPARISON_PAGES.map((page) => ({
  path: `/${page.slug}`,
  title: page.metaTitle,
  description: page.metaDesc,
  h1: page.h1,
  priority: 0.6,
  changefreq: 'monthly' as const,
  lastmod: today(),
  sections: [{ h2: 'I korthet', body: page.intro }],
  faq: page.faq,
  links: page.relatedLinks,
}))

const updroIndexableRoutes = (): StaticSeoRoute[] => [
  ...UPDRO_INDEXABLE_PATHS.map((routePath) => ({
    path: routePath,
    title: 'Updro',
    description: '',
    h1: '',
    priority: routePath === '/' ? 1 : 0.6,
    changefreq: 'weekly' as const,
    lastmod: today(),
  })),
  ...updroComparisonRoutes(),
]

const UPDRO_NOINDEX_PATHS = [
  '/skicka-arende', '/registrera/verkstad', '/for-cykelverkstader', '/mitt-arende', '/offert',
  '/verkstad', '/verkstader',
  ...CYKEL_SEO_PAGES.map((page) => `/${page.slug}`),
  ...CYKEL_CITIES.map((city) => cityLandingPath(city.name)),
  '/dashboard', '/admin', '/logga-in', '/registrera', '/aterstall-losenord', '/nytt-losenord',
]

type PageText = { title: string; description: string; h1: string }

/**
 * First-byte text for Cykelhjälpen's sign-in pages. They are noindex, but an
 * empty <title> shows the bare URL in the tab until the app has loaded.
 */
const CYKEL_ACCOUNT_PAGE_TEXT: Record<string, PageText> = {
  '/logga-in': {
    title: 'Logga in | Cykelhjälpen',
    description: 'Logga in på verkstadssidan hos Cykelhjälpen.',
    h1: 'Logga in',
  },
  '/registrera': {
    title: 'Registrera cykelverkstad | Cykelhjälpen',
    description: 'Registrera din cykelverkstad. Ingen månadsavgift – ni lämnar offert gratis och betalar först när kunden väljer er.',
    h1: 'Anslut din verkstad',
  },
  '/aterstall-losenord': {
    title: 'Glömt lösenord | Cykelhjälpen',
    description: 'Återställ lösenordet till ditt konto hos Cykelhjälpen.',
    h1: 'Glömt lösenord',
  },
  '/nytt-losenord': {
    title: 'Nytt lösenord | Cykelhjälpen',
    description: 'Välj ett nytt lösenord till ditt konto hos Cykelhjälpen.',
    h1: 'Nytt lösenord',
  },
}
CYKEL_ACCOUNT_PAGE_TEXT['/registrera/byra'] = CYKEL_ACCOUNT_PAGE_TEXT['/registrera']

const noindexRoutesFor = (paths: string[], text: Record<string, PageText> = {}): StaticSeoRoute[] => paths.map((routePath) => ({
  path: routePath,
  title: text[routePath]?.title ?? '',
  description: text[routePath]?.description ?? '',
  h1: text[routePath]?.h1 ?? '',
  priority: 0.1,
  changefreq: 'yearly' as const,
  noindex: true,
}))

/**
 * Legacy URLs that still get traffic (old outreach links) and redirect client-side.
 * They must never be indexed themselves, but they point search engines at the
 * live page through a self-non-referencing canonical.
 */
export const LEGACY_ALIAS_ROUTES: { path: string; canonicalPath: string; lang?: 'sv' | 'en' }[] = [
  { path: '/for-verkstader', canonicalPath: '/for-cykelverkstader', lang: 'sv' },
  { path: '/en/for-verkstader', canonicalPath: '/en/for-bike-shops', lang: 'en' },
  { path: '/en/for-cykelverkstader', canonicalPath: '/en/for-bike-shops', lang: 'en' },
]

const legacyAliasRoutes = (): StaticSeoRoute[] => LEGACY_ALIAS_ROUTES.map((alias) => ({
  path: alias.path,
  canonicalPath: alias.canonicalPath,
  title: '',
  description: '',
  h1: '',
  priority: 0.1,
  changefreq: 'yearly' as const,
  noindex: true,
  lang: alias.lang,
}))

const indexableFor = (host: SiteHost): StaticSeoRoute[] => host === 'updro'
  ? updroIndexableRoutes()
  : [...cykelIndexableRoutes(), ...englishRoutes()]

/** An old link shows the live page's title while the app redirects to it. */
const withTargetText = (aliases: StaticSeoRoute[], live: StaticSeoRoute[]): StaticSeoRoute[] => {
  const byPath = new Map(live.map((route) => [route.path, route]))
  return aliases.map((alias) => {
    const target = alias.canonicalPath ? byPath.get(alias.canonicalPath) : undefined
    return target ? { ...alias, title: target.title, description: target.description, h1: target.h1 } : alias
  })
}

const noindexFor = (host: SiteHost): StaticSeoRoute[] => host === 'updro'
  ? noindexRoutesFor(UPDRO_NOINDEX_PATHS)
  : [
      ...noindexRoutesFor(CYKEL_NOINDEX_PATHS, CYKEL_ACCOUNT_PAGE_TEXT),
      ...cykelGatedDirectoryRoutes(),
      ...withTargetText(legacyAliasRoutes(), indexableFor(host)),
    ]


export const getAllStaticSeoRoutes = (host: SiteHost = 'cykelhjalpen') => {
  const map = new Map<string, StaticSeoRoute>()
  for (const route of [...indexableFor(host), ...noindexFor(host)]) map.set(route.path, route)
  // Link Swedish routes back to their English counterpart so both sides emit hreflang.
  for (const route of map.values()) {
    if (route.lang === 'en' && route.altPath) {
      const swedish = map.get(route.altPath)
      if (swedish) map.set(route.altPath, { ...swedish, altPath: route.path, lang: 'sv' })
    }
  }
  return [...map.values()]
}

export const getIndexableSeoRoutes = (host: SiteHost = 'cykelhjalpen') => getAllStaticSeoRoutes(host).filter((route) => !route.noindex)
export const getNoindexSeoRoutes = (host: SiteHost = 'cykelhjalpen') => getAllStaticSeoRoutes(host).filter((route) => route.noindex)

const sitemapAlternates = (host: SiteHost, route: StaticSeoRoute) => {
  if (!route.altPath) return ''
  const isEnglish = route.lang === 'en'
  const svUrl = esc(absFor(host, isEnglish ? route.altPath : route.path))
  const enUrl = esc(absFor(host, isEnglish ? route.path : route.altPath))
  return `<xhtml:link rel="alternate" hreflang="sv" href="${svUrl}"/><xhtml:link rel="alternate" hreflang="en" href="${enUrl}"/><xhtml:link rel="alternate" hreflang="x-default" href="${svUrl}"/>`
}

const priorityXml = (priority: number) => {
  const value = Number.isFinite(priority) ? Math.min(1, Math.max(0, priority)) : 0.5
  return value.toFixed(1)
}

const urlset = (host: SiteHost, routes: StaticSeoRoute[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${routes
    .map((route) => `  <url><loc>${esc(absFor(host, route.path))}</loc><lastmod>${route.lastmod || today()}</lastmod><changefreq>${route.changefreq}</changefreq><priority>${priorityXml(route.priority)}</priority>${sitemapAlternates(host, route)}</url>`)
    .join('\n')}\n</urlset>`

export const generateSitemapXml = (host: SiteHost = 'cykelhjalpen') => {
  const routes = getIndexableSeoRoutes(host).filter((route) =>
    typeof route.path === 'string' && route.path.length > 0 && !shouldNoindexPath(route.path))
  return urlset(host, routes)
}
export const generateSectionSitemapXml = (_section: SitemapSection, host: SiteHost = 'cykelhjalpen') => generateSitemapXml(host)
export const generateSitemapIndexXml = (host: SiteHost = 'cykelhjalpen') =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <sitemap><loc>${siteUrlFor(host)}/sitemap.xml</loc><lastmod>${today()}</lastmod></sitemap>\n</sitemapindex>`

const jsonLd = (host: SiteHost, route: StaticSeoRoute) => {
  const pageLang = route.lang === 'en' ? 'en' : 'sv-SE'
  const siteUrl = siteUrlFor(host)
  const url = absFor(host, route.path)
  const brandName = host === 'updro' ? 'Updro' : 'Cykelhjälpen'
  const areaServed = route.city
    ? { '@type': 'City', name: route.city }
    : CYKEL_CITIES.map((city) => ({ '@type': 'City', name: city.name }))

  const graph: Record<string, unknown>[] = [
    { '@type': 'Organization', '@id': `${siteUrl}/#organization`, name: brandName, legalName: 'Aurora Media AB', url: siteUrl },
    { '@type': 'WebSite', '@id': `${siteUrl}/#website`, url: siteUrl, name: brandName, publisher: { '@id': `${siteUrl}/#organization` }, inLanguage: 'sv-SE' },
    { '@type': 'WebPage', '@id': `${url}#webpage`, url, name: route.title, headline: route.h1, description: route.description, isPartOf: { '@id': `${siteUrl}/#website` }, inLanguage: pageLang },
  ]

  if (host === 'cykelhjalpen') {
    graph.push({
      '@type': 'Service',
      '@id': `${url}#service`,
      name: route.path === '/for-cykelverkstader' ? 'Förmedling av kundförfrågningar till cykelverkstäder' : 'Jämför prisförslag på cykelreparation',
      provider: { '@id': `${siteUrl}/#organization` },
      areaServed,
      serviceType: route.path === '/for-cykelverkstader' ? 'Leadförmedling för cykelverkstäder' : 'Förmedling av cykelreparation och cykelservice',
    })
  }

  if (route.path !== '/') {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Cykelhjälpen', item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: route.h1, item: url },
      ],
    })
  }

  if (route.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: route.faq.map((item) => ({ '@type': 'Question', name: item.q, acceptedAnswer: { '@type': 'Answer', text: item.a } })),
    })
  }

  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}

const alternateLinks = (host: SiteHost, route: StaticSeoRoute) => {
  if (!route.altPath) return []
  const isEnglish = route.lang === 'en'
  const svUrl = absFor(host, isEnglish ? route.altPath : route.path)
  const enUrl = absFor(host, isEnglish ? route.path : route.altPath)
  return [
    `<link rel="alternate" hreflang="sv" href="${svUrl}" data-rh="true" />`,
    `<link rel="alternate" hreflang="en" href="${enUrl}" data-rh="true" />`,
    `<link rel="alternate" hreflang="x-default" href="${svUrl}" data-rh="true" />`,
  ]
}

const robotsContent = (route: StaticSeoRoute) => route.noindex
  ? (route.canonicalPath ? 'noindex, follow' : 'noindex, nofollow')
  : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'

/** Dedicated /og image when one exists for the route (or its Swedish twin). */
const routeOgImage = (host: SiteHost, route: StaticSeoRoute) => {
  if (route.ogImage) return route.ogImage
  if (host === 'cykelhjalpen') {
    const dedicated = cykelOgImagePath(route.path)
      ?? (route.altPath ? cykelOgImagePath(route.altPath) : null)
    if (dedicated) return dedicated
  }
  return undefined
}

const head = (host: SiteHost, route: StaticSeoRoute) => {
  const image = imageFor(host, routeOgImage(host, route))
  const url = absFor(host, route.canonicalPath || route.path)
  const isEnglish = route.lang === 'en'
  return [
    ...alternateLinks(host, route),
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}" data-rh="true" />`,
    `<meta name="robots" content="${robotsContent(route)}" data-rh="true" />`,
    `<link rel="canonical" href="${url}" data-rh="true" />`,
    '<meta property="og:type" content="website" data-rh="true" />',
    `<meta property="og:locale" content="${isEnglish ? 'en_US' : 'sv_SE'}" data-rh="true" />`,
    `<meta property="og:locale:alternate" content="${isEnglish ? 'sv_SE' : 'en_US'}" data-rh="true" />`,
    `<meta property="og:site_name" content="${host === 'updro' ? 'Updro' : 'Cykelhjälpen'}" data-rh="true" />`,
    `<meta property="og:url" content="${url}" data-rh="true" />`,
    `<meta property="og:title" content="${esc(route.title)}" data-rh="true" />`,
    `<meta property="og:description" content="${esc(route.description)}" data-rh="true" />`,
    `<meta property="og:image" content="${image}" data-rh="true" />`,
    `<meta property="og:image:alt" content="${esc(route.h1)}" data-rh="true" />`,
    '<meta name="twitter:card" content="summary_large_image" data-rh="true" />',
    `<meta name="twitter:title" content="${esc(route.title)}" data-rh="true" />`,
    `<meta name="twitter:description" content="${esc(route.description)}" data-rh="true" />`,
    `<meta name="twitter:image" content="${image}" data-rh="true" />`,
    `<script type="application/ld+json" id="static-seo-jsonld" data-rh="true">${jsonLd(host, route)}</script>`,
  ].join('\n    ')
}

const body = (route: StaticSeoRoute) => {
  if (route.lang === 'en') return englishBody(route)
  const primaryHref = route.path === '/for-cykelverkstader'
    ? '/registrera/verkstad'
    : route.city
      ? `/skicka-arende?stad=${encodeURIComponent(route.city)}`
      : '/skicka-arende'
  const primaryLabel = route.path === '/for-cykelverkstader' ? 'Registrera verkstaden gratis' : 'Få prisförslag gratis'
  return `<main id="static-seo-content" data-static-route="${esc(route.path)}"><nav><a href="/">Cykelhjälpen</a></nav><article><h1>${esc(route.h1)}</h1><p>${esc(route.description)}</p><p><a href="${primaryHref}">${primaryLabel}</a></p>${
    route.sections?.map((section) => `<section><h2>${esc(section.h2)}</h2><p>${esc(section.body)}</p></section>`).join('') || ''
  }${
    route.links?.length ? `<section><h2>Relaterade sidor</h2><ul>${route.links.map((link) => `<li><a href="${esc(link.href)}">${esc(link.label)}</a></li>`).join('')}</ul></section>` : ''
  }${
    route.faq?.length ? `<section><h2>Vanliga frågor</h2>${route.faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></article>`).join('')}</section>` : ''
  }</article></main>`
}

const englishBody = (route: StaticSeoRoute) => {
  const primaryHref = route.path === '/en/for-bike-shops'
    ? '/registrera/verkstad'
    : route.city
      ? `/en/submit-request?stad=${encodeURIComponent(route.city)}`
      : '/en/submit-request'
  const primaryLabel = route.path === '/en/for-bike-shops' ? 'Register your bike shop for free' : 'Get free quotes'
  return `<main id="static-seo-content" data-static-route="${esc(route.path)}" lang="en"><nav><a href="/en">Cykelhjälpen</a></nav><article><h1>${esc(route.h1)}</h1><p>${esc(route.description)}</p><p><a href="${primaryHref}">${primaryLabel}</a></p>${
    route.sections?.map((section) => `<section><h2>${esc(section.h2)}</h2><p>${esc(section.body)}</p></section>`).join('') || ''
  }${
    route.links?.length ? `<section><h2>Related pages</h2><ul>${route.links.map((link) => `<li><a href="${esc(link.href)}">${esc(link.label)}</a></li>`).join('')}</ul></section>` : ''
  }${
    route.faq?.length ? `<section><h2>Frequently asked questions</h2>${route.faq.map((item) => `<article><h3>${esc(item.q)}</h3><p>${esc(item.a)}</p></article>`).join('')}</section>` : ''
  }</article></main>`
}

/** Strip every SEO tag the template ships; head() below is the single source of truth. */
const stripTemplateSeoTags = (html: string) =>
  html
    .replace(/<title>[\s\S]*?<\/title>\s*/g, '')
    .replace(/<meta name="description" content="[^"]*"\s*\/?>\s*/g, '')
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>\s*/g, '')
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>\s*/g, '')
    .replace(/<link rel="alternate"[^>]+>\s*/g, '')
    .replace(/<meta property="og:[^>]+>\s*/g, '')
    .replace(/<meta name="twitter:[^>]+>\s*/g, '')
    .replace(/<script[^>]*type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>\s*/g, '')

export const renderStaticHtml = (template: string, route: StaticSeoRoute, host: SiteHost = 'cykelhjalpen') => {
  let html = stripTemplateSeoTags(template)
    .replace('</head>', `    ${head(host, route)}\n  </head>`)

  if (route.lang === 'en') {
    html = html
      .replace(/<html lang="[^"]*"/, '<html lang="en"')
      .replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><main style="padding:2rem;font-family:system-ui,sans-serif"><h2>Cykelhjälpen — compare local bike shops</h2><p>Free and no account needed. Describe your bike problem and compare up to three quotes from local bike shops.</p><p><a href="/en/submit-request">Get free quotes</a> · <a href="/en/bike-repair-linkoping">Linköping</a> · <a href="/en/bike-repair-norrkoping">Norrköping</a> · <a href="/en/bike-repair-uppsala">Uppsala</a> · <a href="/en/bike-repair-lund">Lund</a> · <a href="/en/for-bike-shops">For bike shops</a></main></noscript>`)
  }

  return html.replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root">${body(route)}</div>`)
}

/**
 * Minimal SPA shell (dist/app.html) for dynamic and gated routes
 * (/mitt-arende/<token>, /admin, Updro's /byraer/<slug>, …).
 * Unlike the old /index.html fallback it does NOT pretend to be the homepage:
 * no canonical, no og:url, no homepage body — just a generic title and the
 * app bundle. Robots meta is deliberately omitted: gated prefixes are noindexed
 * via the X-Robots-Tag HTTP header (vercel.json) + useNoindex() client-side,
 * while indexable client-rendered pages (e.g. Updro agency profiles) must not
 * ship noindex in the initial HTML — Google may skip rendering such pages,
 * which would lock them out of the index even after JS sets index,follow.
 */
export const renderAppShellHtml = (template: string, host: SiteHost = 'cykelhjalpen') => {
  const brand = host === 'updro' ? 'Updro' : 'Cykelhjälpen'
  return stripTemplateSeoTags(template).replace('</head>', `    <title>${brand}</title>\n  </head>`)
}

/**
 * Static 404 page written to dist/404.html. Vercel serves it with a real 404
 * status for any path that matches neither a prerendered file nor an app-shell
 * rewrite, ending the soft-404 surface (previously: 200 + homepage + canonical /).
 * The inline script normalizes uppercase URL variants to their lowercase
 * canonical form (Vercel static hosting cannot issue case-transforming 301s).
 * The app bundle still boots so the React <NotFound /> catch-all takes over.
 */
export const renderNotFoundHtml = (template: string, host: SiteHost = 'cykelhjalpen') => {
  const brand = host === 'updro' ? 'Updro' : 'Cykelhjälpen'
  const notFoundHead = [
    `<title>Sidan hittades inte (404) | ${brand}</title>`,
    '<meta name="robots" content="noindex, nofollow" data-rh="true" />',
    '<meta name="description" content="Sidan du söker finns inte. The page you are looking for does not exist." data-rh="true" />',
    '<script>(function(){var p=window.location.pathname;var l=p.toLowerCase();if(p!==l){window.location.replace(l+window.location.search+window.location.hash)}})();</script>',
  ].join('\n    ')
  const homeLinks = host === 'updro'
    ? '<a href="/">Till startsidan</a>'
    : '<a href="/">Till startsidan</a> · <a href="/en" hreflang="en">Homepage (English)</a>'
  const notFoundBody = '<main id="static-seo-content" data-static-route="/__404__" style="padding:2rem;font-family:system-ui,sans-serif;max-width:40rem;margin:0 auto">'
    + '<h1>404 – sidan hittades inte</h1>'
    + '<p>Sidan du letar efter finns inte – den kan ha flyttats eller aldrig publicerats.</p>'
    + '<p lang="en">This page does not exist – it may have moved or never been published.</p>'
    + `<p>${homeLinks}</p>`
    + '</main>'
  return stripTemplateSeoTags(template)
    .replace('</head>', `    ${notFoundHead}\n  </head>`)
    .replace(/<div id="root">[\s\S]*?<\/div>/, `<div id="root">${notFoundBody}</div>`)
}
