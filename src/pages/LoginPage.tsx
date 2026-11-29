import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Label } from '@/components/ui/label'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import CykelNavbar from '@/components/cykelhjalpen/CykelNavbar'
import CykelFooter from '@/components/cykelhjalpen/CykelFooter'
import { Mail, Lock } from 'lucide-react'
import { setSEOMeta } from '@/lib/seoHelpers'
import { getCurrentHost } from '@/lib/hostConfig'
import { useT } from '@/lib/i18n'
import { loginErrorMessage } from '@/lib/authErrors'
import ServiceConnectionError from '@/components/ServiceConnectionError'

const LoginPage = () => {
  const t = useT()
  const { signIn, profile, user, loading: authLoading, profileError, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const workshopPage = useLocation().state?.workshopPage
  const host = getCurrentHost()
  const isCykel = host === 'cykelhjalpen'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  const copy = useMemo(() => ({
    title: t('Logga in | Cykelhjälpen'),
    description: t('Logga in på din verkstadssida hos Cykelhjälpen.'),
    canonical: 'https://cykelhjalpen.se/logga-in',
    welcome: t('Välkommen tillbaka till Cykelhjälpen'),
  }), [t])

  useEffect(() => {
    setSEOMeta({
      title: copy.title,
      description: copy.description,
      canonical: copy.canonical,
      noindex: true,
    })
  }, [copy])

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (loading || authLoading) return
    setLoginError(null)
    setLoading(true)
    try {
      const { error } = await signIn(email.trim(), password)
      if (error) setLoginError(loginErrorMessage(error))
    } catch (error) {
      setLoginError(loginErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!profile || authLoading || profileError) return

    if (profile.role === 'admin') {
      navigate('/admin', { replace: true })
      return
    }

    if (isCykel) {
      if (profile.role !== 'supplier') {
        navigate('/', { replace: true })
        return
      }
      const path = workshopPage?.pathname
      const knownPage = typeof path === 'string' && /^\/dashboard\/verkstad(?:\/(?:arenden|arbetsorder|betalningar|installningar))?\/?$/.test(path)
      navigate(knownPage ? { pathname: path, search: typeof workshopPage.search === 'string' ? workshopPage.search : '' }
        : '/dashboard/verkstad', { replace: true })
      return
    }

    if (profile.role === 'supplier') navigate('/dashboard/supplier', { replace: true })
    else if (profile.role === 'buyer') navigate('/dashboard/buyer', { replace: true })
    else navigate('/', { replace: true })
  }, [profile, authLoading, profileError, navigate, isCykel, workshopPage])

  const Header = isCykel ? CykelNavbar : Navbar
  const PageFooter = isCykel ? CykelFooter : Footer

  return (
    <div className="min-h-screen flex flex-col bg-hero-gradient">
      <Header />
      <main className="flex-1 flex items-center justify-center py-16 px-4">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center rounded-2xl bg-brand-sun p-3 sticker mb-4">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="font-display text-4xl">{t('Logga in')}</h1>
            <p className="text-muted-foreground mt-2">{copy.welcome}</p>
          </div>

          {isCykel && searchParams.get('registrerad') === 'verkstad' && (
            <section aria-label={t('Nästa steg')} className="mb-5 rounded-2xl border border-primary/30 bg-card p-5 space-y-2">
              <h2 className="font-semibold">{t('Kontot är skapat')}</h2>
              <p className="text-sm text-muted-foreground">
                {searchParams.get('steg') === 'logga-in'
                  ? t('Den automatiska inloggningen kunde inte slutföras. Logga in här med ditt nya konto. Du behöver inte registrera verkstaden igen.')
                  : t('Öppna bekräftelsemejlet och följ länken för att bekräfta din e-postadress. Kontrollera även skräpposten. Logga sedan in här.')}
              </p>
              <p className="text-sm text-muted-foreground">{t('Verkstaden granskas innan ni kan svara på kundärenden.')}</p>
              <a href="mailto:info@auroramedia.se" className="inline-block text-sm underline">{t('Behöver du hjälp? Kontakta oss')}</a>
            </section>
          )}

          <div className="bg-card rounded-3xl border-2 border-foreground p-7 sticker">
            {user ? (
              profileError && !authLoading ? (
                <ServiceConnectionError message={profileError} onRetry={() => void refreshProfile()} />
              ) : (
                <p role="status">{t('Läser in ditt konto…')}</p>
              )
            ) : <form onSubmit={handleSubmit} className="space-y-4">
              {(loginError || profileError) && (
                <p role="alert" className="text-sm text-destructive">{t(loginError || profileError || '')}</p>
              )}
              <div>
                <Label htmlFor="email">{t('E-post')}</Label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="pl-10 rounded-xl"
                    placeholder={t('din@epost.se')}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password">{t('Lösenord')}</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  wrapperClassName="mt-1"
                  className="rounded-xl"
                  placeholder="••••••••"
                  required
                  leftIcon={<Lock className="h-4 w-4" />}
                  showLabel={t('Visa lösenord')}
                  hideLabel={t('Dölj lösenord')}
                />
              </div>

              <Button type="submit" disabled={loading || authLoading} className="w-full rounded-full py-6 text-base shadow-brand cta-playful">
                {loading || authLoading ? t('Loggar in…') : t('Logga in')}
              </Button>
            </form>}

            <div className="mt-4 text-center text-sm">
              <Link to="/aterstall-losenord" className="text-primary hover:underline">
                {t('Glömt lösenord?')}
              </Link>
            </div>
          </div>

          <p className="text-center text-sm text-muted-foreground mt-6">
            {t('Inget konto?')}{' '}
            <Link to={isCykel ? '/registrera/verkstad' : '/registrera'} className="text-primary hover:underline font-medium">
              {isCykel ? t('Registrera din verkstad') : t('Registrera dig')}
            </Link>
          </p>
        </div>
      </main>
      <PageFooter />
    </div>
  )
}

export default LoginPage
