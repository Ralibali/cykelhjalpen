import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useState, useRef } from 'react'
import { Button } from '@/components/ui/button'
import CykelLogo from './CykelLogo'
import ThemeToggle from './ThemeToggle'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import NotificationBell from '@/components/NotificationBell'
import { useAuth } from '@/hooks/useAuth'
import { trackClick } from '@/hooks/usePageTracking'
import { useLanguage } from '@/lib/i18n'
import { toEnglishPath } from '@/i18n/routes'

const homeSections = [
  { hash: '#stader', label: 'Städer' },
  { hash: '#sa-fungerar-det', label: 'Så fungerar det' },
  { hash: '#vanliga-fragor', label: 'Vanliga frågor' },
]

const CykelNavbar = ({ requestHref }: { requestHref?: string }) => {
  const [open, setOpen] = useState(false)
  const { isAuthenticated, isAdmin, signOut } = useAuth()
  const { lang, t } = useLanguage()
  const location = useLocation()
  const menuButton = useRef<HTMLButtonElement>(null)
  const requestLink = requestHref ?? (lang === 'en' ? toEnglishPath('/skicka-arende')! : '/skicka-arende')
  const workshopLink = lang === 'en' ? toEnglishPath('/for-cykelverkstader')! : '/for-cykelverkstader'

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center text-sm font-medium text-foreground underline-offset-4 hover:underline ${isActive ? 'underline' : ''}`

  const sectionLinks = homeSections.map(({ hash, label }) => {
    const current = location.pathname === '/' && location.hash === hash
    return (
      <Link key={hash} to={`/${hash}`} className={navLinkClass({ isActive: current })}
        aria-current={current ? 'location' : undefined} onClick={() => setOpen(false)}>
        {t(label)}
      </Link>
    )
  })

  const trackRequest = (placement: string) => trackClick('navbar_request_cta_clicked', 'Få prisförslag', { placement })

  return (
    <header onKeyDown={(event) => {
      if (open && event.key === 'Escape') {
        setOpen(false)
        menuButton.current?.focus()
      }
    }} className="cykel-site-header">
      <div className="cykel-header-row">
        <CykelLogo />

        <nav className="hidden min-[1101px]:flex items-center gap-4 xl:gap-6" aria-label={t('Huvudmeny')}>
          {sectionLinks}
          <NavLink to={workshopLink} className={navLinkClass}>{t('För verkstäder')}</NavLink>
        </nav>

        <div className="hidden min-[1101px]:flex items-center gap-2 xl:gap-3">
          <ThemeToggle />
          <LanguageSwitcher className="cykel-language" />
          {isAuthenticated && <NotificationBell />}
          {isAuthenticated ? (
            <>
              <Button asChild variant="outline" size="sm" className="bg-card"><Link to={isAdmin ? '/admin' : '/dashboard/verkstad'}>{t('Mitt konto')}</Link></Button>
              <Button variant="ghost" size="sm" className="text-destructive" onClick={() => signOut()}>{t('Logga ut')}</Button>
            </>
          ) : (
            <Button asChild variant="outline" size="sm" className="bg-card"><Link to="/logga-in">{t('Logga in')}</Link></Button>
          )}
          <Button asChild size="sm" className="rounded-[.75rem]"><Link to={requestLink} onClick={() => trackRequest('desktop')}>{t('Få prisförslag')}</Link></Button>
        </div>

        <div className="min-[1101px]:hidden flex items-center gap-1.5">
          <div className="hidden min-[380px]:flex"><ThemeToggle /></div>
          <LanguageSwitcher className="cykel-language" />
          <button type="button" ref={menuButton} className="inline-flex h-11 w-11 items-center justify-center rounded-full" aria-controls={open ? 'cykel-mobile-menu' : undefined} aria-label={open ? t('Stäng meny') : t('Öppna meny')} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav id="cykel-mobile-menu" aria-label={t('Huvudmeny')} className="min-[1101px]:hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-card">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-3 px-4 py-4 sm:px-6">
            {sectionLinks}
            <NavLink to={workshopLink} onClick={() => setOpen(false)} className={navLinkClass}>{t('För verkstäder')}</NavLink>
            <div className="flex flex-col gap-2 pt-3 border-t border-border">
              <div className="min-[380px]:hidden"><ThemeToggle /></div>
              {isAuthenticated ? (
                <>
                  <Button asChild variant="outline" size="sm" className="bg-card" onClick={() => setOpen(false)}><Link to={isAdmin ? '/admin' : '/dashboard/verkstad'}>{t('Mitt konto')}</Link></Button>
                  <Button variant="ghost" size="sm" className="text-destructive" onClick={() => { signOut(); setOpen(false) }}>{t('Logga ut')}</Button>
                </>
              ) : (
                <Button asChild variant="outline" size="sm" className="bg-card" onClick={() => setOpen(false)}><Link to="/logga-in">{t('Logga in')}</Link></Button>
              )}
              <Button asChild size="sm" className="rounded-[.75rem]" onClick={() => setOpen(false)}><Link to={requestLink} onClick={() => trackRequest('mobile')}>{t('Få prisförslag')}</Link></Button>
            </div>
          </div>
        </nav>
      )}
    </header>
  )
}

export default CykelNavbar
