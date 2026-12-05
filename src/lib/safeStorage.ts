// localStorage that never throws. With cookies blocked (Safari "Block all
// cookies", Firefox strict settings) every access to window.localStorage
// throws SecurityError. Callers that only remember small preferences should
// carry on without them instead of failing the page.

const storage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export const readStorage = (key: string): string | null => {
  try {
    return storage()?.getItem(key) ?? null
  } catch {
    return null
  }
}

export const writeStorage = (key: string, value: string): void => {
  try {
    storage()?.setItem(key, value)
  } catch {
    // Blocked or full: the value only lives for this page view.
  }
}

export const removeStorage = (key: string): void => {
  try {
    storage()?.removeItem(key)
  } catch {
    // Blocked: nothing to remove.
  }
}
