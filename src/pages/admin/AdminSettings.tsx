import { AdminLayout } from './AdminDashboard'
import { getCurrentHost } from '@/lib/hostConfig'
import { TRIAL_LEADS, TRIAL_DAYS, MAX_OFFERS_PER_PROJECT, PLANS } from '@/lib/constants'
import {
  CHOICE_WINDOW_DAYS,
  FREE_WINS_FOR_NEW_WORKSHOP,
  LEAD_FEE_KR,
  MAX_QUOTES_PER_REQUEST,
  QUOTE_WINDOW_DAYS,
} from '@/lib/pricing'
import { useT } from '@/lib/i18n'

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between gap-4 p-3 rounded-lg bg-muted/50">
    <span className="text-sm">{label}</span>
    <span className="font-semibold text-right">{value}</span>
  </div>
)

/** Cykelhjälpen: pay-on-win, no monthly fee. */
const CykelSettings = () => {
  const t = useT()
  return (
    <div className="space-y-6 max-w-2xl">
      <div className="bg-card rounded-xl border p-5">
        <h2 className="font-display font-semibold text-lg mb-1">{t('Prismodell för verkstäder')}</h2>
        <p className="text-sm text-muted-foreground mb-4">
          {t('Verkstaden lämnar offert gratis och betalar bara när kunden väljer den.')}
        </p>
        <div className="space-y-3">
          <Row label={t('Månadsavgift')} value={t('0 kr')} />
          <Row label={t('Avgift per vunnet jobb')} value={t('{n} kr exkl. moms', { n: LEAD_FEE_KR })} />
          <Row label={t('Gratis vunna jobb för nya verkstäder')} value={t('{n} st', { n: FREE_WINS_FOR_NEW_WORKSHOP })} />
          <Row label={t('Provision på reparationen')} value={t('0 %')} />
        </div>
      </div>

      <div className="bg-card rounded-xl border p-5">
        <h2 className="font-display font-semibold text-lg mb-4">{t('Ärenden')}</h2>
        <div className="space-y-3">
          <Row label={t('Max offerter per ärende')} value={t('{n} st', { n: MAX_QUOTES_PER_REQUEST })} />
          <Row label={t('Tid för verkstäder att lämna offert')} value={t('{n} dagar', { n: QUOTE_WINDOW_DAYS })} />
          <Row label={t('Tid för kunden att välja')} value={t('{n} dagar', { n: CHOICE_WINDOW_DAYS })} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t('Värdena styrs av databasen och edge-funktionerna. Sidan visar dem bara; ändringar görs i koden. V2-funktioner slår du på under Funktioner (V2).')}
      </p>
    </div>
  )
}

const UpdroSettings = () => {
  const t = useT()
  return (
    <div className="space-y-6 max-w-2xl">
      <div className="bg-card rounded-xl border p-5">
        <h2 className="font-display font-semibold text-lg mb-4">{t('Aktuella systemvärden')}</h2>
        <div className="space-y-3">
          <Row label={t('Trial-dagar')} value={t('{n} dagar', { n: TRIAL_DAYS })} />
          <Row label={t('Trial-leads')} value={t('{n} st', { n: TRIAL_LEADS })} />
          <Row label={t('Max offerter per uppdrag')} value={t('{n} st', { n: MAX_OFFERS_PER_PROJECT })} />
        </div>
      </div>

      <div className="bg-card rounded-xl border p-5">
        <h2 className="font-display font-semibold text-lg mb-4">{t('Prisplaner')}</h2>
        <div className="space-y-3">
          {PLANS.map(plan => (
            <div key={plan.id} className="flex justify-between items-center p-3 rounded-lg bg-muted/50">
              <div>
                <p className="text-sm font-medium">{plan.name}</p>
                <p className="text-xs text-muted-foreground">{plan.id === 'monthly' ? t('Obegränsade') : '1'} {t('leads')}</p>
              </div>
              <span className="font-semibold">{plan.price} kr {plan.per}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

const AdminSettings = () => {
  const t = useT()
  return (
    <AdminLayout>
      <h1 className="font-display text-2xl font-bold mb-6">{t('Inställningar')}</h1>
      {getCurrentHost() === 'cykelhjalpen' ? <CykelSettings /> : <UpdroSettings />}
    </AdminLayout>
  )
}

export default AdminSettings
