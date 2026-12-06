import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { HomeFacts, HomeHero, HomeSteps } from '@/components/HomeHero'
import { HomeReveal } from '@/components/HomeReveal'
import { buildCykelHomeFaqs } from '@/components/cykelhjalpen/CykelHomeTrust'
import { ArrowUpRight } from 'lucide-react'
import { useV2Flag } from '@/hooks/useV2Flag'
import { getCityImage } from '@/lib/cykelCityImages'
import { CYKEL_CITIES, SERVICE_CITIES, cityLandingPath, requestPath } from '@/lib/cykelCities'
import { trackClick } from '@/hooks/usePageTracking'
import { usePageSeo } from '@/i18n/usePageSeo'
import { useLanguage, useT } from '@/lib/i18n'
import { toEnglishPath } from '@/i18n/routes'
import '@/home-design.css'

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
    <div className="home-page home-cycle">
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

      <HomeFacts lang={lang} />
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

        <section id="stader" className="home-section home-catalog">
          <HomeReveal className="home-container">
            <div className="home-section-top">
              <h2>{text('Cykelverkstäder nära dig', 'Bike shops near you')}</h2>
              {directoryOn && lang === 'sv' && <Link className="home-text-link" to="/verkstader">Till verkstadskatalogen <ArrowUpRight size={17} aria-hidden="true" /></Link>}
            </div>
            <p className="home-section-intro">{text('Hitta lokala guider om cykelservice, priser och reparationer i din stad.', 'Find local guides to bicycle servicing, prices and repairs in your city.')}</p>
            <div className="home-cities">
              {CYKEL_CITIES.map(city => (
                <Link className="home-city" key={city.slug} to={localized(cityLandingPath(city.name))} onClick={() => trackClick('home_v3_city_clicked', city.name, { city: city.name })}>
                  <img src={getCityImage(city.name).small} alt="" loading="lazy" width="640" height="400" />
                  <h3>{city.name} <ArrowUpRight size={20} aria-hidden="true" /></h3>
                </Link>
              ))}
            </div>
          </HomeReveal>
        </section>

        <section id="vanliga-fragor" className="home-section">
          <HomeReveal className="home-container home-faq-layout">
            <h2>{text('Vanliga frågor', 'Common questions')}</h2>
            <div className="home-faq">
              {faqs.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
            </div>
          </HomeReveal>
        </section>

        <section className="home-recruit">
          <div className="home-recruit-image">
            <img src="/images/home/workshop-480.webp" srcSet="/images/home/workshop-480.webp 480w, /images/home/workshop-960.webp 960w" sizes="(min-width: 760px) 50vw, 100vw" loading="lazy" width="960" height="640" alt="" />
          </div>
          <div className="home-recruit-copy">
            <h2>{text('Har du en cykelverkstad?', 'Do you run a bike shop?')}</h2>
            <p>{text('Få förfrågningar från cyklister i din stad. De två första kunderna du vinner är gratis. Därefter betalar du 50 kr exkl. moms per jobb när kunden väljer din offert.', 'Get repair requests from cyclists in your city. The first two customers you win are free. After that, you pay SEK 50 excluding VAT per job when a customer chooses your quote.')}</p>
            <Link className="home-button" to={localized('/for-cykelverkstader')} onClick={() => trackClick('home_v3_workshop_cta', 'För verkstäder')}>{text('Så ansluter du verkstaden', 'How to join as a workshop')} <ArrowUpRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>
      <CykelFooter homeDesign />
    </div>
  )
}

export default CykelhjalpenIndexV3
