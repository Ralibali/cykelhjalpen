// Paths used in personal email links. Keep their tokens out of reporting and indexing.
export const PERSONAL_LINK_PREFIXES = [
  '/mitt-arende',
  '/mina-svar',
  '/offert',
  '/avregistrera',
  '/avsluta-paminnelser',
] as const

export const withoutEnglishPrefix = (path: string) =>
  path.replace(/^\/en(?=\/|$)/i, '') || '/'
