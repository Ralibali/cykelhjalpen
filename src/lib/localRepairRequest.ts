import { getCykelCity, type CykelCityName } from './cykelCities'
import type { BIKE_TYPES, REPAIR_CATEGORIES } from './bikeRequestForm'

type RepairContext = {
  problem?: (typeof REPAIR_CATEGORIES)[number]
  bikeType?: (typeof BIKE_TYPES)[number]
}

// Only preselect details established by the page. A general repair, price or
// district page does not tell us which bike or problem the cyclist has.
const SERVICE_CONTEXT: Record<string, RepairContext> = {
  punktering: { problem: 'Punktering / däckbyte' },
  'dackbyte-cykel': { problem: 'Punktering / däckbyte' },
  bromsservice: { problem: 'Bromsar' },
  vaxeljustering: { problem: 'Växlar / kedja' },
  kedjebyte: { problem: 'Växlar / kedja' },
  cykelservice: { problem: 'Service / genomgång' },
  'varservice-cykel': { problem: 'Service / genomgång' },
  'hjul-och-ekrar': { problem: 'Hjul / ekrar' },
  'elcykel-reparation': { problem: 'Elcykel-problem', bikeType: 'Elcykel' },
  'elsparkcykel-reparation': { bikeType: 'Elsparkcykel' },
}

/** Use the Swedish source slug for both languages; the form accepts these values. */
export function localRepairRequestPath(
  page: { slug: string; city: CykelCityName },
  basePath = '/skicka-arende',
): string {
  const city = getCykelCity(page.city)
  const suffix = `-${city.slug}`
  const service = page.slug.endsWith(suffix) ? page.slug.slice(0, -suffix.length) : ''
  const context = SERVICE_CONTEXT[service]
  const params = new URLSearchParams({ stad: city.slug })
  if (context?.problem) params.set('problem', context.problem)
  if (context?.bikeType) params.set('cykel', context.bikeType)
  return `${basePath}?${params.toString()}`
}

/** The free offer is the request, while the independent workshop quotes for repair. */
export function localRepairServiceSchema(canonical: string, city: string, lang: 'sv' | 'en' = 'sv') {
  const english = lang === 'en'
  return {
    '@type': 'Service',
    '@id': `${canonical}#service`,
    name: english ? `Compare bike repair quotes in ${city}` : `Jämför prisförslag på cykelreparation i ${city}`,
    serviceType: english ? 'Bike repair quote comparison' : 'Förmedling av cykelreparation och cykelservice',
    provider: { '@id': 'https://cykelhjalpen.se/#organization' },
    areaServed: { '@type': 'City', name: city },
    offers: {
      '@type': 'Offer',
      name: english ? 'Free quote request' : 'Kostnadsfri offertförfrågan',
      price: '0',
      priceCurrency: 'SEK',
      description: english
        ? 'Sending a request is free. The workshop quotes its own price for the repair.'
        : 'Det är gratis att skicka ett ärende. Verkstaden lämnar ett separat pris för reparationen.',
    },
  }
}
