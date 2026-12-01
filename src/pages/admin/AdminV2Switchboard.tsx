import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ExternalLink, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { AdminLayout } from './AdminDashboard'
import { supabase } from '@/integrations/supabase/client'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useT } from '@/lib/i18n'
import { asV2Client } from '@/lib/v2/optionalClient'
import { setV2FlagEnabled } from '@/lib/v2/flags'
import { setV2CityState } from '@/lib/v2/cities'
import {
  CITY_STATE_LABEL,
  CITY_STATE_ORDER,
  GATE_RULES,
  PARENT_FLAG,
  cityConfigForState,
  cityRequestRule,
  cityWarning,
  gateOf,
  groupFlags,
} from '@/lib/v2/adminSwitchboard'
import type { V2CityConfigRow, V2CityState, V2FeatureFlagRow, V2FlagKey } from '@/lib/v2/contracts'

const INSTALL_DOC = 'https://github.com/Ralibali/cykelhjalpen/blob/main/docs/v2/INSTALL.md'
const CONTRACTS_DOC = 'https://github.com/Ralibali/cykelhjalpen/blob/main/docs/v2/CONTRACTS.md#7-rollout--activation-gates'

type Loaded =
  | { status: 'loading' }
  | { status: 'not_installed' }
  | { status: 'error'; message: string }
  | { status: 'ready'; flags: V2FeatureFlagRow[]; cities: V2CityConfigRow[]; approvedByCity: Record<string, number> }

type Pending =
  | { kind: 'flag'; flag: V2FeatureFlagRow; enabled: boolean }
  | { kind: 'city'; city: V2CityConfigRow; state: V2CityState }

/** PostgREST answers "table missing" with PGRST205 (or 42P01 from Postgres). */
const isMissingTable = (error: { code?: string; message?: string } | null) =>
  !!error && (error.code === 'PGRST205' || error.code === '42P01' || /does not exist|could not find the table/i.test(error.message ?? ''))

const logAudit = async (action: string, targetType: string, details: Record<string, unknown>) => {
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return
  const { error } = await supabase.from('audit_log').insert({
    admin_id: auth.user.id,
    action,
    target_type: targetType,
    details: details as never,
  })
  if (error) console.error('audit_log', error.message)
}

const AdminV2Switchboard = () => {
  const t = useT()
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' })
  const [pending, setPending] = useState<Pending | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoaded({ status: 'loading' })
    const v2 = asV2Client(supabase)
    const [flagResult, cityResult, workshopResult] = await Promise.all([
      v2.from('v2_feature_flags').select('key, enabled, rollout, description, updated_at'),
      v2.from('v2_city_configs').select('city_slug, city_name, state, cluster_slug, demand_open, auto_approve_requests, directory_indexable, price_index_public, target_active_workshops, notes'),
      supabase.from('workshops').select('city, approved').eq('approved', true),
    ])
    if (isMissingTable(flagResult.error)) {
      setLoaded({ status: 'not_installed' })
      return
    }
    const error = flagResult.error || cityResult.error || workshopResult.error
    if (error) {
      setLoaded({ status: 'error', message: error.message })
      return
    }
    const approvedByCity: Record<string, number> = {}
    for (const row of workshopResult.data || []) {
      if (row.city) approvedByCity[row.city] = (approvedByCity[row.city] || 0) + 1
    }
    setLoaded({
      status: 'ready',
      flags: (flagResult.data || []) as V2FeatureFlagRow[],
      cities: (cityResult.data || []) as V2CityConfigRow[],
      approvedByCity,
    })
  }, [])

  useEffect(() => { void load() }, [load])

  const enabledKeys = useMemo(
    () => new Set(loaded.status === 'ready' ? loaded.flags.filter((flag) => flag.enabled).map((flag) => flag.key) : []),
    [loaded],
  )

  const confirm = async () => {
    if (!pending) return
    setSaving(true)
    try {
      if (pending.kind === 'flag') {
        await setV2FlagEnabled(pending.flag.key as V2FlagKey, pending.enabled)
        await logAudit(pending.enabled ? 'feature_flag_enabled' : 'feature_flag_disabled', 'feature_flag', { key: pending.flag.key })
        toast.success(pending.enabled ? t('{key} är påslagen.', { key: pending.flag.key }) : t('{key} är avstängd.', { key: pending.flag.key }))
      } else {
        await setV2CityState(pending.city.city_slug, cityConfigForState(pending.state))
        await logAudit('city_state_changed', 'v2_city_config', {
          city_slug: pending.city.city_slug,
          from: pending.city.state,
          to: pending.state,
        })
        toast.success(t('{city} har status {state}.', { city: pending.city.city_name, state: t(CITY_STATE_LABEL[pending.state]) }))
      }
      setPending(null)
      await load()
    } catch {
      toast.error(t('Kunde inte spara. Är du inloggad som admin?'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <AdminLayout>
      <div className="max-w-4xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold">{t('Funktioner (V2)')}</h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              {t('Allt i V2 är avstängt tills du slår på det här. Varje flagga har en grind: slå bara på när villkoret är uppfyllt. Varje ändring hamnar i audit-loggen.')}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loaded.status === 'loading'}>
            <RefreshCw className="h-4 w-4 mr-1" /> {t('Uppdatera')}
          </Button>
        </div>

        {loaded.status === 'loading' && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> {t('Läser in…')}
          </div>
        )}

        {loaded.status === 'error' && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
            {t('Kunde inte läsa V2-inställningarna: {msg}', { msg: loaded.message })}
          </div>
        )}

        {loaded.status === 'not_installed' && (
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <h2 className="font-display font-semibold text-lg">{t('V2 finns inte i databasen än')}</h2>
            <p className="text-sm">
              {t('Koden är klar, men tabellerna är inte installerade i produktion. Kör statusfilen, installationsfilen och statusfilen igen i Supabase SQL Editor.')}
            </p>
            <Button asChild variant="outline" size="sm">
              <a href={INSTALL_DOC} target="_blank" rel="noreferrer">
                {t('Öppna installationsguiden')} <ExternalLink className="h-3.5 w-3.5 ml-1" />
              </a>
            </Button>
          </div>
        )}

        {loaded.status === 'ready' && (
          <>
            <section className="rounded-xl border bg-card p-5">
              <h2 className="font-display font-semibold text-lg mb-1">{t('Städer')}</h2>
              <p className="text-sm text-muted-foreground mb-4">
                {t('Statusen styr om nya ärenden publiceras direkt. Städer som saknas här följer den gamla regeln.')}
              </p>
              {loaded.cities.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('Inga städer inlagda.')}</p>
              ) : (
                <div className="divide-y">
                  {[...loaded.cities].sort((a, b) => a.city_name.localeCompare(b.city_name, 'sv')).map((city) => {
                    const approved = loaded.approvedByCity[city.city_name] || 0
                    const warning = cityWarning(city, approved)
                    return (
                      <div key={city.city_slug} className="py-3 grid gap-2 md:grid-cols-[10rem_1fr_14rem] md:items-start">
                        <div>
                          <p className="font-medium">{city.city_name}</p>
                          <p className="text-xs text-muted-foreground">
                            {approved === 1 ? t('1 godkänd verkstad') : t('{n} godkända verkstäder', { n: approved })}
                          </p>
                        </div>
                        <div className="text-sm">
                          <p>{t(cityRequestRule(city))}</p>
                          {warning && (
                            <p className="mt-1 flex items-start gap-1.5 text-amber-700 dark:text-amber-400">
                              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" /> {t(warning)}
                            </p>
                          )}
                        </div>
                        <Select
                          value={city.state}
                          onValueChange={(value) => {
                            if (value !== city.state) setPending({ kind: 'city', city, state: value as V2CityState })
                          }}
                        >
                          <SelectTrigger aria-label={t('Status för {city}', { city: city.city_name })}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CITY_STATE_ORDER.map((state) => (
                              <SelectItem key={state} value={state}>{t(CITY_STATE_LABEL[state])} ({state})</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {groupFlags(loaded.flags).map(({ group, flags }) => (
              <section key={group.id} className="rounded-xl border bg-card p-5">
                <h2 className="font-display font-semibold text-lg mb-3">{t(group.title)}</h2>
                <div className="divide-y">
                  {flags.map((flag) => {
                    const gate = gateOf(flag.description)
                    const parent = PARENT_FLAG[flag.key]
                    const parentOff = parent && !enabledKeys.has(parent)
                    return (
                      <div key={flag.key} className="py-3 flex items-start justify-between gap-4">
                        <div className="min-w-0 text-sm">
                          <p className="font-mono text-xs break-all">{flag.key}</p>
                          <p className="mt-1">{flag.description}</p>
                          {gate && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              <a className="underline" href={CONTRACTS_DOC} target="_blank" rel="noreferrer">{gate}</a>
                              {GATE_RULES[gate] ? `: ${t(GATE_RULES[gate])}` : ''}
                            </p>
                          )}
                          {parentOff && flag.enabled && (
                            <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                              {t('Gör inget förrän {parent} också är påslagen.', { parent })}
                            </p>
                          )}
                        </div>
                        <Switch
                          checked={flag.enabled}
                          onCheckedChange={(checked) => setPending({ kind: 'flag', flag, enabled: checked })}
                          aria-label={flag.key}
                        />
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </>
        )}
      </div>

      <AlertDialog open={pending !== null} onOpenChange={(open) => { if (!open && !saving) setPending(null) }}>
        <AlertDialogContent>
          {pending?.kind === 'flag' && (
            <AlertDialogHeader>
              <AlertDialogTitle>
                {pending.enabled ? t('Slå på {key}?', { key: pending.flag.key }) : t('Stäng av {key}?', { key: pending.flag.key })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {pending.flag.description}
                {pending.enabled && gateOf(pending.flag.description) && GATE_RULES[gateOf(pending.flag.description)!]
                  ? ` ${t('Grind')}: ${t(GATE_RULES[gateOf(pending.flag.description)!])}`
                  : ''}
                {pending.enabled && PARENT_FLAG[pending.flag.key] && !enabledKeys.has(PARENT_FLAG[pending.flag.key])
                  ? ` ${t('Den gör inget förrän {parent} också är påslagen.', { parent: PARENT_FLAG[pending.flag.key] })}`
                  : ''}
              </AlertDialogDescription>
            </AlertDialogHeader>
          )}
          {pending?.kind === 'city' && loaded.status === 'ready' && (
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t('Ändra {city} till {state}?', { city: pending.city.city_name, state: t(CITY_STATE_LABEL[pending.state]) })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t('Nya ärenden')}: {t(cityRequestRule(cityConfigForState(pending.state)))}
                {(() => {
                  const warning = cityWarning(cityConfigForState(pending.state), loaded.approvedByCity[pending.city.city_name] || 0)
                  return warning ? ` ${t(warning)}` : ''
                })()}
              </AlertDialogDescription>
            </AlertDialogHeader>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>{t('Avbryt')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(event) => { event.preventDefault(); void confirm() }}
            >
              {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
              {t('Spara')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  )
}

export default AdminV2Switchboard
