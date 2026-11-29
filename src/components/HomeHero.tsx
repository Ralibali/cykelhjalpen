import React, { type FormEvent } from 'react'
import { SERVICE_CITIES } from '../../supabase/functions/_shared/service-cities'

type Language = 'sv' | 'en'

/** The same form works in the prerendered HTML and after React starts. */
export function HomeHero({ lang = 'sv', onStart }: { lang?: Language; onStart?: (city: string) => void }) {
  const text = (sv: string, en: string) => lang === 'en' ? en : sv
  const submit = (event: FormEvent<HTMLFormElement>) => {
    if (!onStart) return
    event.preventDefault()
    onStart(String(new FormData(event.currentTarget).get('stad') || ''))
  }

  return (
    <section className="home-hero" aria-labelledby="home-title">
      <img className="home-hero-image" src="/images/home/hero-1600.avif" srcSet="/images/home/hero-640.avif 640w, /images/home/hero-960.avif 960w, /images/home/hero-1600.avif 1600w, /images/home/hero-1920.avif 1920w" sizes="100vw" width="1600" height="1067" alt={text('Händer som skruvar på en cykel i en cykelverkstad', 'Hands repairing a bike in a workshop')} {...{ fetchpriority: 'high' }} />
      <div className="home-container home-hero-content">
        <div className="home-hero-copy">
          <h1 id="home-title">{text('Vad behöver din cykel hjälp med?', 'What does your bike need?')}</h1>
          <p className="home-hero-intro">{text('Beskriv felet en gång. Verkstäder i din stad kan svara med pris, tid och om de kan hämta cykeln. Du väljer själv vem du vill anlita.', 'Describe the problem once. Local bike shops can reply with a price, a time estimate and pickup options. You choose who to go with.')}</p>
          <form className="home-start" method="get" action={lang === 'en' ? '/en/submit-request' : '/skicka-arende'} onSubmit={submit}>
            <label htmlFor="home-city">{text('Var finns cykeln?', 'Where is the bike?')}</label>
            <div className="home-start-controls">
              <select name="stad" id="home-city" defaultValue="">
                <option value="">{text('Välj stad', 'Choose city')}</option>
                {SERVICE_CITIES.map(city => <option key={city.slug} value={city.slug}>{city.name}</option>)}
              </select>
              <button type="submit" className="home-button">{text('Beskriv felet', 'Describe the problem')}</button>
            </div>
          </form>
          <ul className="home-facts">
            <li>{text('Kostar ingenting', 'Costs nothing')}</li>
            <li>{text('Högst tre svar', 'Up to three replies')}</li>
            <li>{text('Du bestämmer själv', 'You decide')}</li>
          </ul>
        </div>
      </div>
    </section>
  )
}

export function HomeSteps({ lang = 'sv' }: { lang?: Language }) {
  const steps = lang === 'en' ? [
    ['Describe the problem', 'Tell us what happens when you ride. You can add photos and say whether you need pickup.'],
    ['Read the quotes', 'Shops that can take the job reply. We email you a personal link to see their quotes.'],
    ['Choose a workshop', 'Compare the price, time and pickup options. Choose a shop if a quote suits you.'],
  ] : [
    ['Beskriv felet', 'Berätta vad som händer när du cyklar. Du kan lägga till bilder och ange om du behöver hämtning.'],
    ['Läs verkstädernas svar', 'Verkstäder som kan ta jobbet lämnar prisförslag. Du får en personlig länk till svaren via mejl.'],
    ['Välj verkstad', 'Jämför pris, tid och möjlighet till hämtning. Välj en verkstad om ett förslag passar dig.'],
  ]
  return (
    <section id="sa-fungerar-det" className="home-section">
      <div className="home-container">
        <h2 className="home-section-heading">{lang === 'en' ? 'How it works' : 'Så går det till'}</h2>
        <ol className="home-grid home-steps">
          {steps.map(([title, body], index) => (
            <li className="home-step" key={title}><span aria-hidden="true" className="home-number">{index + 1}</span><h3>{title}</h3><p>{body}</p></li>
          ))}
        </ol>
      </div>
    </section>
  )
}
