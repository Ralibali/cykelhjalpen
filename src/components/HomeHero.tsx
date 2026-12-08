import React, { type FormEvent } from 'react'
import { ArrowRight, MapPin, Wrench, CopyCheck } from 'lucide-react'
import { SERVICE_CITIES } from '../../supabase/functions/_shared/service-cities'

type Language = 'sv' | 'en'
type LanguageProps = { lang?: Language }

export function HomeFacts({ lang = 'sv' }: LanguageProps) {
  const facts = lang === 'en'
    ? ['Free for cyclists', 'Up to three replies', 'You decide']
    : ['Kostar ingenting', 'Högst tre svar', 'Du bestämmer själv']
  return <ul className="home-facts">{facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
}

const quickStarts = [
  { sv: 'Punka', en: 'Flat tyre', category: 'Punktering' },
  { sv: 'Växlarna hoppar', en: 'Skipping gears', category: 'Växlar' },
  { sv: 'Svaga bromsar', en: 'Weak brakes', category: 'Bromsar' },
  { sv: 'Service', en: 'Servicing', category: 'Service' },
  { sv: 'Elcykel', en: 'E-bike trouble', category: 'Elcykel-problem' },
]

/** Native links and a GET form also work during the first paint, before React starts. */
export function HomeHero({ lang = 'sv', onStart, onQuickStart }: LanguageProps & {
  onStart?: (city: string) => void
  onQuickStart?: (event: React.MouseEvent<HTMLAnchorElement>, category: string, label: string) => void
}) {
  const text = (sv: string, en: string) => lang === 'en' ? en : sv
  const action = text('/skicka-arende', '/en/submit-request')
  const [city, setCity] = React.useState('')
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (!onStart) return
    event.preventDefault()
    onStart(String(new FormData(event.currentTarget).get('stad') || ''))
  }
  return (
    <section className="home-hero" aria-labelledby="home-title">
      <div className="home-container">
        <h1 id="home-title">{text('Cykelhjälp', 'Bike repairs')}{' '}<br />{text('nära dig.', 'near you.')}</h1>
        <p className="home-hero-intro">{text(
          'Med Cykelhjälpen kan du som cyklist jämföra pris och tid hos lokala cykelverkstäder. Beskriv felet gratis utan konto. Upp till tre verkstäder kan svara.',
          'Cykelhjälpen helps cyclists compare repair prices and availability at local bike shops. Describe the problem for free without an account. Up to three shops can reply.',
        )}</p>
        <form className="home-start" method="get" action={action} onSubmit={submit}>
          <label className="home-city-select">
            <MapPin size={17} aria-hidden="true" />
            <span className="home-sr-only">{text('Var finns cykeln?', 'Where is the bike?')}</span>
            <select name="stad" value={city} onChange={event => setCity(event.target.value)}>
              <option value="">{text('Välj stad', 'Choose a city')}</option>
              {SERVICE_CITIES.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
            </select>
          </label>
          <button type="submit" className="home-button">{text('Beskriv felet', 'Describe the problem')} <ArrowRight size={17} aria-hidden="true" /></button>
        </form>
        <nav className="home-chips" aria-label={text('Starta ett ärende för ett vanligt cykelproblem', 'Start a request for a common bike problem')}>
          {quickStarts.map(({ sv, en, category }) => {
            const query = new URLSearchParams()
            if (city) query.set('stad', city)
            query.set('problem', category)
            const label = text(sv, en)
            return <a key={category} className="home-chip" href={action + '?' + query} onClick={event => onQuickStart?.(event, category, label)}>{label}</a>
          })}
        </nav>
      </div>
    </section>
  )
}

export function HomeSteps({ lang = 'sv' }: LanguageProps) {
  const steps = lang === 'en' ? [
    ['Describe the problem', 'Tell us what happens when you ride. Add a photo or ask for pickup if you need it.'],
    ['Compare the quotes', 'When a shop replies, we email you a personal link. Compare prices, timing and pickup options.'],
    ['Choose a workshop', 'If a quote works for you, select it to get in touch with the shop and arrange your repair.'],
  ] : [
    ['Beskriv problemet', 'Berätta vad som händer när du cyklar. Lägg gärna till en bild och ange om du behöver hämtning.'],
    ['Jämför prisförslagen', 'När en verkstad svarar får du en personlig länk via mejl. Jämför pris, tid och möjlighet till hämtning.'],
    ['Välj verkstad', 'Passar ett prisförslag? Välj det så får du kontakt med verkstaden och kan bestämma en tid.'],
  ]
  const icons = [Wrench, CopyCheck, MapPin]
  return (
    <section id="sa-fungerar-det" className="home-section home-how">
      <div className="home-container">
        <h2>{lang === 'en' ? 'How does it work?' : 'Hur fungerar det?'}</h2>
        <ol className="home-steps">
          {steps.map(([title, body], index) => {
            const Icon = icons[index]
            return <li key={title}><Icon aria-hidden="true" strokeWidth={1.6} /><h3>{title}</h3><p>{body}</p></li>
          })}
        </ol>
      </div>
    </section>
  )
}

export function HomeFaq({ lang = 'sv', faqs }: LanguageProps & { faqs: { q: string; a: string }[] }) {
  return (
    <section id="vanliga-fragor" className="home-section">
      <div className="home-container home-faq-layout">
        <h2>{lang === 'en' ? 'Common questions' : 'Vanliga frågor'}</h2>
        <div className="home-faq">
          {faqs.map(({ q, a }) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
