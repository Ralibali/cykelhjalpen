type Vars = Record<string, string | number>

export function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, key) => (key in vars ? String(vars[key]) : m))
}

export type TFunction = (sv: string, vars?: Vars) => string
