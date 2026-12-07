import React, { type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, ChevronDown, CopyCheck, MapPin, Plus, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { SERVICE_CITIES } from '../../supabase/functions/_shared/service-cities'

// React 18 forwards the native lowercase spelling to the server HTML and browser.
const heroImagePriority = { fetchpriority: 'high' }

type Language = 'sv' | 'en'
type LanguageProps = { lang?: Language }

function HomeFacts({ lang = 'sv' }: LanguageProps) {
  const facts = lang === 'en'
    ? ['Free for cyclists', 'Up to three replies', 'You decide']
    : ['Kostar ingenting', 'Högst tre svar', 'Du bestämmer själv']
  return (
    <ul className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
      {facts.map(fact => (
        <li key={fact} className="inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" /> {fact}
        </li>
      ))}
    </ul>
  )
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
    <section className="bg-hero-gradient" aria-labelledby="home-title">
      <div className="container mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:gap-10 md:py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
        <div>
          <h1 id="home-title" className="font-display text-5xl leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            {text('Cykelhjälp', 'Bike repairs')}{' '}
            <span className="block italic text-accent">{text('nära dig.', 'near you.')}</span>
          </h1>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground md:text-xl">{text(
            'Beskriv felet en gång. Lokala verkstäder som kan ta jobbet svarar med pris och tid. Du behöver inget konto.',
            'Describe the problem once. Local bike shops that can take the job reply with a price and a time. No account needed.',
          )}</p>
          <form className="mt-6 flex flex-wrap items-center gap-3" method="get" action={action} onSubmit={submit}>
            <label className="relative w-full min-[440px]:w-44">
              <MapPin className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-primary" aria-hidden="true" />
              <span className="sr-only">{text('Var finns cykeln?', 'Where is the bike?')}</span>
              <select
                className="h-14 w-full cursor-pointer appearance-none rounded-full border border-input bg-card pl-11 pr-9 text-base font-medium text-foreground"
                name="stad" value={city} onChange={event => setCity(event.target.value)}
              >
                <option value="">{text('Välj stad', 'Choose a city')}</option>
                {SERVICE_CITIES.map(({ slug, name }) => <option key={slug} value={slug}>{name}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-primary" aria-hidden="true" />
            </label>
            <Button type="submit" size="lg" className="cta-playful h-14 w-full rounded-full px-7 min-[440px]:w-auto">
              {text('Beskriv felet', 'Describe the problem')} <ArrowRight aria-hidden="true" />
            </Button>
          </form>
          <nav className="mt-4 flex flex-wrap gap-2" aria-label={text('Starta ett ärende för ett vanligt cykelproblem', 'Start a request for a common bike problem')}>
            {quickStarts.map(({ sv, en, category }) => {
              const query = new URLSearchParams()
              if (city) query.set('stad', city)
              query.set('problem', category)
              const label = text(sv, en)
              return (
                <a key={category} className="inline-flex min-h-11 items-center rounded-full border bg-card px-3.5 text-sm font-medium transition-colors hover:border-primary hover:text-primary" href={action + '?' + query} onClick={event => onQuickStart?.(event, category, label)}>
                  {label}
                </a>
              )
            })}
          </nav>
          <HomeFacts lang={lang} />
        </div>
        <div className="sticker overflow-hidden rounded-[2rem] bg-card">
          <img
            src="/images/home/hero-960.avif"
            srcSet="/images/home/hero-640.avif 640w, /images/home/hero-960.avif 960w, /images/home/hero-1600.avif 1600w"
            sizes="(min-width: 1152px) 510px, (min-width: 1024px) 44vw, 100vw"
            width="960" height="640" {...heroImagePriority}
            className="aspect-[3/2] w-full object-cover lg:aspect-[4/3]"
            alt={text('En mekaniker arbetar med ramen på en cykel.', 'A mechanic works on a bicycle frame.')}
          />
        </div>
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
    <section id="sa-fungerar-det" className="scroll-mt-16 py-14 md:py-20">
      <div className="container mx-auto max-w-6xl px-4">
        <h2 className="font-display text-4xl md:text-5xl">{lang === 'en' ? 'How does it work?' : 'Hur fungerar det?'}</h2>
        <ol className="mt-7 grid gap-5 md:mt-9 md:grid-cols-3">
          {steps.map(([title, body], index) => {
            const Icon = icons[index]
            return (
              <li key={title} className="sticker rounded-3xl bg-card p-6 md:p-7">
                <span className="inline-flex rounded-2xl bg-primary/10 p-3 text-primary"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className="mt-4 font-display text-2xl">{title}</h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{body}</p>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}

export function HomeFaq({ lang = 'sv', faqs }: LanguageProps & { faqs: { q: string; a: string }[] }) {
  return (
    <section id="vanliga-fragor" className="scroll-mt-16 py-14 md:py-20">
      <div className="container mx-auto grid max-w-6xl items-start gap-7 px-4 lg:grid-cols-[1fr_2fr] lg:gap-12">
        <h2 className="font-display text-4xl md:text-5xl">{lang === 'en' ? 'Common questions' : 'Vanliga frågor'}</h2>
        <div className="space-y-3">
          {faqs.map(({ q, a }) => (
            <details key={q} className="group rounded-2xl border bg-card">
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-5 py-3 font-display text-xl [&::-webkit-details-marker]:hidden">
                {q} <Plus className="h-5 w-5 shrink-0 text-primary transition-transform group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="px-5 pb-5 leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
