import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { HomeFaq, HomeHero, HomeSteps } from '@/components/HomeHero'
import { Button } from '@/components/ui/button'
import { buildCykelHomeFaqs } from '@/components/cykelhjalpen/CykelHomeTrust'
import { ArrowRight } from 'lucide-react'
import { useV2Flag } from '@/hooks/useV2Flag'
import { getCityImage } from '@/lib/cykelCityImages'
import { CYKEL_CITIES, SERVICE_CITIES, cityLandingPath, requestPath } from '@/lib/cykelCities'
import { trackClick } from '@/hooks/usePageTracking'
import { usePageSeo } from '@/i18n/usePageSeo'
import { useLanguage, useT } from '@/lib/i18n'
import { toEnglishPath } from '@/i18n/routes'

const CykelhjalpenIndexV3 = () => {
  const t = useT()
  const navigate = useNavigate()
  const { lang } = useLanguage()
  const pageSeo = usePageSeo('/')
  const directoryOn = useV2Flag('v2.directory.public_profiles') === true
  const faqs = buildCykelHomeFaqs(t)
  const text = (sv: string, en: string) => lang === 'en' ? en : sv
  // Under the /en router basename, Link `to` values are in-router paths: use the
  // English twins so EN visitors never land on Swedish slugs.
  const localized = (svPath: string) =>
    lang === 'en' ? (toEnglishPath(svPath) ?? svPath) : svPath

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': 'https://cykelhjalpen.se/#website',
        url: 'https://cykelhjalpen.se/',
        name: 'Cykelhjälpen',
        inLanguage: lang === 'en' ? 'en' : 'sv-SE',
      },
      {
        '@type': 'Service',
        '@id': 'https://cykelhjalpen.se/#service',
        name: text('Jämförelsetjänst för cykelreparationer', 'Bike repair comparison service'),
        serviceType: text('Jämförelse av lokala cykelverkstäder', 'Comparison of local bike shops'),
        areaServed: SERVICE_CITIES.map(({ name }) => ({ '@type': 'City', name })),
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'SEK' },
        description: text('Jämför prisförslag från verkstäder som kan ta emot din cykel.', 'Compare quotes from local workshops that can take your bike.'),
      },
      {
        '@type': 'FAQPage',
        mainEntity: faqs.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ],
  }

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{text('Cykelhjälpen – jämför lokala cykelverkstäder', 'Cykelhjälpen – compare local bike shops')}</title>
        <meta name="description" content={text('Beskriv cykelfelet, välj stad och jämför verkstädernas pris, tid och möjlighet till hämtning. Gratis för cyklister och utan konto.', 'Describe the bike problem, choose a city and compare shop quotes, timing and pickup options. Free for cyclists with no account needed.')} />
        <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
        <link rel="canonical" href={pageSeo.canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Cykelhjälpen" />
        <meta property="og:title" content={text('Cykelhjälpen – jämför innan du väljer verkstad', 'Cykelhjälpen – compare before choosing a bike shop')} />
        <meta property="og:description" content={text('Ett formulär, lokala svar och friheten att välja själv.', 'One form, local responses and the freedom to choose.')} />
        <meta property="og:url" content={pageSeo.canonical} />
        <meta property="og:image" content="https://cykelhjalpen.se/og/hem.jpg" />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <CykelNavbar />
      <main id="home-main">
        <HomeHero lang={lang} onStart={(city) => {
          trackClick('home_primary_cta_clicked', 'Få prisförslag gratis', { city })
          navigate(requestPath({ city }, localized('/skicka-arende')))
        }} onQuickStart={(event, category, label) => {
          trackClick('home_quickstart_clicked', label, { problem: category })
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          navigate(localized('/skicka-arende') + event.currentTarget.search)
        }} />
        <HomeSteps lang={lang} />

        <section id="stader" className="scroll-mt-16 border-y bg-muted/40 py-14 md:py-20">
          <div className="container mx-auto max-w-6xl px-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
              <h2 className="font-display text-4xl md:text-5xl">{text('Cykelverkstäder nära dig', 'Bike shops near you')}</h2>
              {directoryOn && lang === 'sv' && (
                <Link className="inline-flex min-h-11 items-center gap-2 font-medium text-primary hover:underline" to="/verkstader">
                  Till verkstadskatalogen <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </div>
            <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted-foreground">{text('Hitta lokala guider om cykelservice, priser och reparationer i din stad.', 'Find local guides to bicycle servicing, prices and repairs in your city.')}</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
              {CYKEL_CITIES.map(city => (
                <Link className="sticker flex items-stretch overflow-hidden rounded-2xl bg-card sm:block sm:rounded-3xl" key={city.slug} to={localized(cityLandingPath(city.name))} onClick={() => trackClick('home_v3_city_clicked', city.name, { city: city.name })}>
                  <img className="h-16 w-24 shrink-0 object-cover sm:aspect-[16/9] sm:h-auto sm:w-full lg:aspect-[4/3]" src={getCityImage(city.name).small} alt="" loading="lazy" width="640" height="387" />
                  <h3 className="flex flex-1 items-center justify-between gap-2 px-4 font-display text-xl sm:py-4 sm:text-2xl">
                    {city.name} <ArrowRight className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  </h3>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <HomeFaq lang={lang} faqs={faqs} />

        <section className="container mx-auto max-w-6xl px-4">
          <div className="sticker grid overflow-hidden rounded-[2rem] bg-brand-dark text-background md:grid-cols-2">
            <img className="aspect-[2/1] h-full w-full object-cover" src="/images/home/workshop-480.webp" srcSet="/images/home/workshop-480.webp 480w, /images/home/workshop-960.webp 960w" sizes="(min-width: 1152px) 560px, (min-width: 768px) 50vw, 100vw" loading="lazy" width="960" height="473" alt="" />
            <div className="self-center p-6 sm:p-8 lg:p-12">
              <h2 className="font-display text-3xl sm:text-4xl">{text('Har du en cykelverkstad?', 'Do you run a bike shop?')}</h2>
              <p className="mt-4 leading-relaxed text-background/85">{text('Få förfrågningar från cyklister i din stad. De två första kunderna du vinner är gratis. Därefter betalar du 50 kr exkl. moms per jobb när kunden väljer din offert.', 'Get repair requests from cyclists in your city. The first two customers you win are free. After that, you pay SEK 50 excluding VAT per job when a customer chooses your quote.')}</p>
              <Button asChild size="lg" className="mt-6 h-auto min-h-12 whitespace-normal rounded-full bg-accent px-5 py-3 text-accent-foreground hover:bg-accent/90">
                <Link to={localized('/for-cykelverkstader')} onClick={() => trackClick('home_v3_workshop_cta', 'För verkstäder')}>
                  {text('Så ansluter du verkstaden', 'How to join as a workshop')} <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      <CykelFooter homeDesign />
    </div>
  )
}

export default CykelhjalpenIndexV3
