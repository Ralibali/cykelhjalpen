import { Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useT } from '@/lib/i18n'

export default function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const t = useT()

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      aria-label={dark ? t('Byt till ljust tema') : t('Byt till mörkt tema')}
      className="inline-flex items-center justify-center w-11 h-11 sm:w-9 sm:h-9 rounded-full border-2 border-[hsl(var(--ink))] bg-card hover:bg-accent hover:text-accent-foreground transition-colors"
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  )
}
