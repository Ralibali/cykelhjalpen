import { Link } from 'react-router-dom'
import CykelLogo from './CykelLogo'
import LanguageSwitcher from '@/components/LanguageSwitcher'
import { CYKEL_CITIES, cityLandingPath } from '@/lib/cykelCities'
import { useLanguage, useT } from '@/lib/i18n'
import { toEnglishPath } from '@/i18n/routes'
import { useV2Flag } from '@/hooks/useV2Flag'

const CykelFooter = ({ homeDesign = false }: { homeDesign?: boolean }) => {
  const t = useT()
  const { lang } = useLanguage()
  // Under the /en router basename, Link `to` values are in-router paths.
  // Map Swedish paths to their English twins so EN visitors never hit
  // Swedish slugs (which client-redirect back to /en).
  const localized = (svPath: string) =>
    lang === 'en' ? (toEnglishPath(svPath) ?? svPath) : svPath
  // /guider finns publikt först när flaggan slås på (G-C1) — länka aldrig till 404.
  const contentSurfaceOn = useV2Flag('v2.seo.content_surface') === true
  return (
  <footer className="border-t border-border bg-muted/30 mt-24">
    <div className="container mx-auto px-4 py-12 grid grid-cols-1 gap-x-6 gap-y-7 min-[380px]:grid-cols-2 md:grid-cols-4">
      <div className="min-[380px]:col-span-2 md:col-span-1">
        <CykelLogo />
        <p className="mt-3 text-sm text-muted-foreground max-w-xs">
          {homeDesign ? (lang === 'en' ? 'Cykelhjälpen is made by Aurora Media AB in Linköping.' : 'Cykelhjälpen görs av Aurora Media AB i Linköping.') : t('Beskriv ditt cykelproblem och jämför prisförslag från verkstäder som kan hjälpa dig.')}
        </p>
        <div className="mt-4"><LanguageSwitcher /></div>
      </div>

      <div>
        <h3 className="font-display font-semibold mb-3">{t('Välj stad')}</h3>
        <ul className="text-sm md:space-y-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center md:[&_a]:min-h-0">
          {CYKEL_CITIES.map((city) => (
            <li key={city.name}><Link to={localized(cityLandingPath(city.name))} className="hover:text-primary">{t('Cykelverkstad {city}', { city: city.name })}</Link></li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="font-display font-semibold mb-3">{t('För cyklister')}</h3>
        <ul className="text-sm md:space-y-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center md:[&_a]:min-h-0">
          <li><Link to={localized('/skicka-arende')} className="hover:text-primary">{t('Skicka cykelärende')}</Link></li>
          <li><Link to={localized('/#sa-fungerar-det')} className="hover:text-primary">{t('Så fungerar det')}</Link></li>
          <li><Link to={localized('/vad-kostar-cykelreparation-linkoping')} className="hover:text-primary">{t('Priser på cykelreparation')}</Link></li>
          {lang === 'sv' && <li><Link to="/blogg" className="hover:text-primary">Blogg för cyklister</Link></li>}
          {contentSurfaceOn && <li><Link to="/guider" className="hover:text-primary">{t('Guider och råd')}</Link></li>}
        </ul>
      </div>

      <div>
        <h3 className="font-display font-semibold mb-3">{t('För verkstäder')}</h3>
        <ul className="text-sm md:space-y-2 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center md:[&_a]:min-h-0">
          <li><Link to={localized('/for-cykelverkstader')} className="hover:text-primary">{t('Få fler lokala kunder')}</Link></li>
          <li><Link to="/registrera/verkstad" className="hover:text-primary">{t('Registrera verkstaden')}</Link></li>
          <li><Link to="/logga-in" className="hover:text-primary">{t('Logga in')}</Link></li>
          <li><a href="mailto:info@auroramedia.se" className="hover:text-primary">{t('Kontakta oss')}</a></li>
        </ul>
      </div>
    </div>

    <div className="border-t border-border">
      <div className="container mx-auto px-4 py-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
        <div className="text-center md:text-left">
          <p className="font-medium text-foreground/80">Cykelhjälpen · Aurora Media AB</p>
          <p>{t('Säte: Linköping')} · <a href="mailto:info@auroramedia.se" className="hover:text-primary">info@auroramedia.se</a></p>
        </div>
        <div className="text-center md:text-right space-y-1">
          <p>{t('© {year} Cykelhjälpen. Alla rättigheter reserverade.', { year: new Date().getFullYear() })}</p>
          <p><Link to="/villkor" className="hover:text-primary">{t('Villkor')}</Link> · <Link to="/integritetspolicy" className="hover:text-primary">{t('Integritet')}</Link> · <Link to="/cookies" className="hover:text-primary">{t('Cookies')}</Link></p>
        </div>
      </div>
    </div>
  </footer>
  )
}

export default CykelFooter
