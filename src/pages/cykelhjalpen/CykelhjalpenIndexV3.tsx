import { Link, useNavigate } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { HomeHero, HomeSteps } from '@/components/HomeHero'
import { HomeReveal } from '@/components/HomeReveal'
import { buildCykelHomeFaqs } from '@/components/cykelhjalpen/CykelHomeTrust'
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

      <CykelNavbar />
      <main id="home-main">
        <HomeHero lang={lang} onStart={(city) => {
          trackClick('home_primary_cta_clicked', 'Få prisförslag gratis', { city })
          navigate(requestPath({ city }, localized('/skicka-arende')))
        }} />
        <HomeSteps lang={lang} />

        <section id="stader" className="home-section home-soft">
          <HomeReveal className="home-container">
            <h2 className="home-section-heading">{text('Lokala cykelguider', 'Local cycling guides')}</h2>
            <div className="home-grid home-cities">
              {CYKEL_CITIES.map(city => (
                <Link className="home-card home-city" key={city.slug} to={localized(cityLandingPath(city.name))} onClick={() => trackClick('home_v3_city_clicked', city.name, { city: city.name })}>
                  <img className="home-city-image" src={getCityImage(city.name).small} alt="" loading="lazy" width="640" height="400" />
                  <h3>{city.name}</h3>
                </Link>
              ))}
            </div>
          </HomeReveal>
        </section>

        <section className="home-section">
          <HomeReveal className="home-container">
            <h2 className="home-section-heading">{text('Det här brukar folk skriva om', 'Common bike problems')}</h2>
            <div className="home-chips">
              {[
                [text('Punka', 'Flat tyre'), 'Punktering'], [text('Växlarna hoppar', 'Skipping gears'), 'Växlar'], [text('Bromsarna tar dåligt', 'Weak brakes'), 'Bromsar'], [text('Vårservice', 'Spring service'), 'Service'], [text('Elcykeln krånglar', 'E-bike trouble'), 'Elcykel-problem'],
              ].map(([label, problem]) => <Link className="home-chip" key={problem} to={`${localized('/skicka-arende')}?problem=${encodeURIComponent(problem)}`} onClick={() => trackClick('home_quickstart_clicked', label, { problem })}>{label}</Link>)}
            </div>
          </HomeReveal>
        </section>

        <section id="vanliga-fragor" className="home-section" style={{ paddingTop: 0 }}>
          <HomeReveal className="home-container home-faq-layout">
            <h2>{text('Bra att veta', 'Good to know')}</h2>
            <div className="home-faq">
              {[
                [text('Kostar det något?', 'Does it cost anything?'), text('Nej. Du betalar bara verkstaden, om du väljer att anlita någon.', 'No. You only pay the workshop if you choose to use one.')],
                [text('Hur många svar får jag?', 'How many replies will I get?'), text('Högst tre. Det ska vara lätt att jämföra, inte jobbigt.', 'Up to three. Comparing should be easy, not a chore.')],
                [text('Måste jag välja någon?', 'Do I have to choose a workshop?'), text('Nej. Passar inget så låter du bli.', 'No. If none of the replies suit you, leave it at that.')],
              ].map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
              {/* Keep the original structured-data answers available to visitors. */}
              <details className="home-more"><summary>{text('Fler frågor om Cykelhjälpen', 'More about Cykelhjälpen')}</summary>{faqs.map(({ q, a }) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</details>
            </div>
          </HomeReveal>
        </section>

        <section className="home-section" style={{ paddingTop: 0 }}>
          <HomeReveal className="home-container">
            <div className="home-recruit">
              <div><p className="home-eyebrow">{text('För verkstäder', 'For workshops')}</p><h2>{text('Har du en cykelverkstad?', 'Do you run a bike workshop?')}</h2><p>{text('Få jobb från folk i stan som redan vet vad de vill ha hjälp med. Ingen månadsavgift. De två första kunderna du vinner är gratis, sen kostar det 50 kr exkl. moms per jobb.', 'Get jobs from people nearby who know what they need help with. No monthly fee. The first two customers you win are free, then it costs SEK 50 excluding VAT per job.')}</p></div>
              <Link className="home-button" to={localized('/for-cykelverkstader')} onClick={() => trackClick('home_v3_workshop_cta', 'Founding Partner')}>{text('Läs mer och anslut', 'Learn more and join')} <span aria-hidden="true">↗</span></Link>
            </div>
          </HomeReveal>
        </section>
      </main>
      <CykelFooter homeDesign />
    </div>
  )
}

export default CykelhjalpenIndexV3
