// Keeps the app working when the browser blocks storage.
//
// With all cookies blocked (Safari "Block all cookies", strict Firefox
// settings, some in-app browsers) every read of window.localStorage throws
// SecurityError. The Supabase client reads it while the app loads, so the
// whole bundle failed and visitors only saw the static HTML: the request form
// never started. When storage is blocked we put an in-memory Storage in its
// place. Nothing survives a reload, but the page works.
//
// Imported first in main.tsx, before anything else can touch storage.

class MemoryStorage implements Storage {
  private items = new Map<string, string>()
  get length() { return this.items.size }
  clear() { this.items.clear() }
  getItem(key: string) { return this.items.has(key) ? this.items.get(key)! : null }
  key(index: number) { return [...this.items.keys()][index] ?? null }
  removeItem(key: string) { this.items.delete(key) }
  setItem(key: string, value: string) { this.items.set(key, String(value)) }
}

/**
 * True when the storage can be read. Only a failing read counts as blocked: a
 * full storage still holds the visitor's saved session, and replacing it would
 * hide that. Writes are already guarded where they matter.
 */
export const storageWorks = (read: () => Storage): boolean => {
  try {
    read().getItem('__cykelhjalpen_storage_probe__')
    return true
  } catch {
    return false
  }
}

/** Replaces blocked storages with memory. Returns the names it replaced. */
export function installStorageFallback(target: Window = window): string[] {
  const replaced: string[] = []
  for (const name of ['localStorage', 'sessionStorage'] as const) {
    if (storageWorks(() => target[name])) continue
    try {
      Object.defineProperty(target, name, { value: new MemoryStorage(), configurable: true })
      replaced.push(name)
    } catch {
      // The property cannot be redefined here; callers keep their own guards.
    }
  }
  return replaced
}

if (typeof window !== 'undefined') {
  const replaced = installStorageFallback()
  if (replaced.length) console.warn(`Storage blocked; using memory for ${replaced.join(' and ')}.`)
}
