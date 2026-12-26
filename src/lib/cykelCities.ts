import { SERVICE_CITIES, type ServiceCityName } from '../../supabase/functions/_shared/service-cities'
export { SERVICE_CITIES, SERVICE_CITY_NAMES } from '../../supabase/functions/_shared/service-cities'

// Editorial city guides are separate from cities accepting registrations.
export const CYKEL_CITIES = [
  {
    name: 'Linköping',
    slug: 'linkoping',
    exampleArea: 'Ryd, Vasastaden eller Vallastaden',
    areas: 'Innerstaden, Ryd, Vallastaden, Lambohov och Ekholmen',
    localIntro: 'Campus Valla, stora arbetsplatser och tydliga cykelstråk gör cykeln viktig för både studenter och pendlare.',
    districts: ['Innerstaden', 'Ryd', 'Vallastaden', 'Lambohov', 'Ekholmen', 'Skäggetorp', 'Tannefors', 'Berga', 'Tallboda', 'Ljungsbro', 'Sturefors', 'Malmslätt'],
  },
  {
    name: 'Norrköping',
    slug: 'norrkoping',
    exampleArea: 'Centrum, Hageby eller Kneippen',
    areas: 'Centrum, Hageby, Kneippen, Vilbergen och Ingelsta',
    localIntro: 'Campus Norrköping, Resecentrum och de täta stadsdelarna gör cykeln till ett naturligt transportmedel.',
    districts: ['Centrum', 'Hageby', 'Kneippen', 'Vilbergen', 'Ingelsta'],
  },
  {
    name: 'Uppsala',
    slug: 'uppsala',
    exampleArea: 'Flogsta, Luthagen eller Sala backe',
    areas: 'Flogsta, Luthagen, Sala backe, Kåbo och Årsta',
    localIntro: 'Uppsala är en av Sveriges största cykel- och studentstäder, där många är beroende av en fungerande vardagscykel.',
    districts: ['Flogsta', 'Luthagen', 'Sala backe', 'Kåbo', 'Årsta'],
  },
  {
    name: 'Lund',
    slug: 'lund',
    exampleArea: 'Delphi, Vildanden eller Klostergården',
    areas: 'Delphi, Vildanden, Klostergården, Norra Fäladen och Centrum',
    localIntro: 'Skriv var du kan lämna cykeln i Lund, till exempel nära stationen eller på Norra Fäladen. Behöver du hämtning från Delphi eller Vildanden, ange området så att verkstaden kan bedöma pris och tid.',
    districts: ['Delphi', 'Vildanden', 'Klostergården', 'Norra Fäladen', 'Centrum'],
  },
] as const

export type CykelCityName = ServiceCityName
export type CykelCity = {
  name: CykelCityName
  slug: string
  exampleArea: string
  areas: string
  localIntro: string
  districts: readonly string[]
}

export const DEFAULT_CYKEL_CITY: CykelCityName = 'Linköping'

export const isCykelCity = (value: unknown): value is CykelCityName => (
  typeof value === 'string' && SERVICE_CITIES.some((city) => city.name === value)
)

export const getCykelCity = (value: unknown): CykelCity => {
  const guide = CYKEL_CITIES.find((city) => city.name === value || city.slug === value)
  if (guide) return guide
  const city = SERVICE_CITIES.find((entry) => entry.name === value || entry.slug === value)
  return city
    ? { ...city, exampleArea: '', areas: '', localIntro: '', districts: [] }
    : CYKEL_CITIES[0]
}

export const cityQuery = (city: CykelCityName) => `/skicka-arende?stad=${getCykelCity(city).slug}`

/** Resolves a ?stad= value (slug or city name, case-insensitive) to a city name, or null. */
export const resolveCykelCityParam = (value: unknown): CykelCityName | null => {
  if (typeof value !== 'string') return null
  const needle = value.trim().toLowerCase()
  if (!needle) return null
  const match = SERVICE_CITIES.find(
    (city) => city.slug === needle || city.name.toLowerCase() === needle,
  )
  return match ? match.name : null
}

/** Never let a missing or inconsistent directory location default to a different workshop city. */
export function workshopCity(name: unknown, slug: unknown): CykelCityName | null {
  const byName = resolveCykelCityParam(name)
  const bySlug = resolveCykelCityParam(slug)
  if (typeof name === 'string' && name.trim() && !byName) return null
  if (typeof slug === 'string' && slug.trim() && !bySlug) return null
  if (byName && bySlug && byName !== bySlug) return null
  return byName ?? bySlug
}

/** Generic request URL. City is added only when the caller already chose one. */
export const requestPath = (opts?: { city?: string | null; problem?: string | null }, base = '/skicka-arende') => {
  const params = new URLSearchParams()
  const city = resolveCykelCityParam(opts?.city)
  if (city) params.set('stad', getCykelCity(city).slug)
  if (opts?.problem) params.set('problem', opts.problem)
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

export const slugify = (value: string) =>
  value.toLowerCase().replace(/å|ä/g, 'a').replace(/ö/g, 'o').replace(/\s+/g, '-')

export const cityLandingPath = (city: CykelCityName) => {
  const match = getCykelCity(city)
  if (!CYKEL_CITIES.some((guide) => guide.name === city)) return cityQuery(city)
  return `/cykelverkstad-${match.slug}`
}
