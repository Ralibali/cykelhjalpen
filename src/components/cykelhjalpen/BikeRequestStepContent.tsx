import type { ChangeEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Baby,
  BatteryCharging,
  Bike,
  CalendarCheck,
  CalendarDays,
  Camera,
  Check,
  CircleDot,
  Cog,
  Disc3,
  Flame,
  Gauge,
  HelpCircle,
  LifeBuoy,
  Lightbulb,
  MapPin,
  Mountain,
  Package,
  Route,
  Wrench,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { CustomerTerms } from '@/components/legal/CustomerTerms'
import Turnstile from './Turnstile'
import { SERVICE_CITIES, getCykelCity, isCykelCity } from '@/lib/cykelCities'
import { BIKE_TYPES, REPAIR_CATEGORIES, URGENCY_OPTIONS, type BikeRequestFormState } from '@/lib/bikeRequestForm'
import { appendQuoteDetail, bikeQuoteHelp } from '@/lib/bikeQuoteHelp'
import { useT } from '@/lib/i18n'

export const BIKE_TYPE_ICONS: Record<string, LucideIcon> = {
  'Vanlig cykel': Bike,
  'Elcykel': Zap,
  'Elsparkcykel': Gauge,
  'Mountainbike': Mountain,
  'Racercykel': Route,
  'Lådcykel': Package,
  'Barncykel': Baby,
  'Annat': HelpCircle,
}

export const REPAIR_CATEGORY_ICONS: Record<string, LucideIcon> = {
  'Punktering / däckbyte': CircleDot,
  'Bromsar': Disc3,
  'Växlar / kedja': Cog,
  'Service / genomgång': Wrench,
  'Elcykel-problem': BatteryCharging,
  'Hjul / ekrar': LifeBuoy,
  'Lyse / elektronik': Lightbulb,
  'Annat': HelpCircle,
}

export const URGENCY_ICONS: Record<string, LucideIcon> = {
  asap: Flame,
  this_week: CalendarDays,
  flexible: CalendarCheck,
}

const SYMPTOM_SUGGESTIONS_SV = [
  'Hoppar ur växeln',
  'Bromsarna tar dåligt',
  'Gnisslar eller skriker vid tramp',
  'Punktering',
  'Kedjan hoppar av',
  'Startar inte / laddar inte (el)',
  'Hjulet vinglar',
  'Växlarna går trögt',
]

interface Props {
  step: number
  invalidField?: string
  form: BikeRequestFormState
  files: File[]
  imagePreviews: { file: File; url: string }[]
  turnstileResetKey: number
  update: <K extends keyof BikeRequestFormState>(key: K, value: BikeRequestFormState[K]) => void
  setStep: (step: number) => void
  onFiles: (event: ChangeEvent<HTMLInputElement>) => void
  onRemoveFile: (file: File) => void
  onTurnstileVerify: (token: string) => void
  onTurnstileExpire: () => void
  onBikeTypeSelect?: (type: string) => void
}

const ChoiceCard = ({
  selected,
  onClick,
  icon: Icon,
  children,
  compact = false,
  vehicle = false,
  id,
}: {
  id?: string
  selected: boolean
  onClick: () => void
  icon?: LucideIcon
  children: ReactNode
  compact?: boolean
  vehicle?: boolean
}) => (
  <motion.button
    id={id}
    type="button"
    onClick={onClick}
    aria-pressed={selected}
    whileTap={{ scale: 0.99 }}
    className={`group relative text-left rounded-xl border transition-colors ${
      vehicle ? 'min-w-0 px-1.5 py-2.5 sm:p-4' : compact ? 'px-4 py-3' : 'p-4'
    } ${
      selected
        ? 'border-primary bg-primary text-primary-foreground'
        : 'border-border bg-card hover:border-foreground'
    }`}
  >
    <span className={vehicle ? 'flex flex-col items-center gap-1 sm:flex-row sm:gap-3' : 'flex items-center gap-3'}>
      {Icon && (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-xl p-2 transition-colors ${
            selected ? 'bg-primary-foreground/15 text-primary-foreground' : 'bg-muted text-accent'
          }`}
        >
          <Icon className="h-5 w-5" />
        </span>
      )}
      <span className={`font-medium leading-snug ${compact ? 'text-sm' : 'text-sm sm:text-base'}`}>{children}</span>
      {selected && (
        <motion.span
          initial={{ scale: 0, rotate: -45 }}
          animate={{ scale: 1, rotate: 0 }}
          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary ${vehicle ? 'absolute right-1.5 top-1.5 sm:static sm:ml-auto' : 'ml-auto'}`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </motion.span>
      )}
    </span>
  </motion.button>
)

const StepLabel = ({ children, hint }: { children: ReactNode; hint?: string }) => (
  <div>
    <Label className="font-display text-xl">{children}</Label>
    {hint && <p className="text-sm text-muted-foreground mt-1">{hint}</p>}
  </div>
)

const stepTransition = {
  initial: { opacity: 0, x: 24 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -24 },
  transition: { duration: 0.25, ease: 'easeOut' as const },
}

const BikeRequestStepContent = ({
  step,
  invalidField,
  form,
  files,
  imagePreviews,
  turnstileResetKey,
  update,
  setStep,
  onFiles,
  onRemoveFile,
  onTurnstileVerify,
  onTurnstileExpire,
  onBikeTypeSelect,
}: Props) => {
  const t = useT()
  const validationProps = (field: keyof BikeRequestFormState) => invalidField === field
    ? { 'aria-invalid': true as const, 'aria-describedby': 'request-validation' }
    : {}
  const selectedCity = isCykelCity(form.city) ? getCykelCity(form.city) : null
  const SYMPTOM_SUGGESTIONS = SYMPTOM_SUGGESTIONS_SV.map((symptom) => t(symptom))

  if (step === 0) {
    return (
      <motion.div key="step-0" {...stepTransition} className="space-y-5">
        <StepLabel hint={t('Välj det alternativ som ligger närmast – verkstaden hjälper dig med resten.')}>
          {t('Vilken typ av fordon behöver hjälp?')}
        </StepLabel>
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          {BIKE_TYPES.map((type) => (
            <ChoiceCard
              vehicle
              id={type === BIKE_TYPES[0] ? 'bike-type-first' : undefined}
              key={type}
              selected={form.bike_type === type}
              onClick={() => (onBikeTypeSelect ? onBikeTypeSelect(type) : update('bike_type', type))}
              icon={BIKE_TYPE_ICONS[type] || Bike}
            >
              {t(type)}
            </ChoiceCard>
          ))}
        </div>
      </motion.div>
    )
  }

  if (step === 1) {
    const help = bikeQuoteHelp(form.description, form.repair_category, t)
    return (
      <motion.div key="step-1" {...stepTransition} className="space-y-6">
        <div className="space-y-4">
          <StepLabel hint={t('Du behöver inte själv veta exakt vad som är fel.')}>
            {t('Vad behöver du hjälp med?')}
          </StepLabel>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {REPAIR_CATEGORIES.map((category) => (
              <ChoiceCard
                id={category === REPAIR_CATEGORIES[0] ? 'category-first' : undefined}
                key={category}
                compact
                selected={form.repair_category === category}
                onClick={() => update('repair_category', category)}
                icon={REPAIR_CATEGORY_ICONS[category] || Wrench}
              >
                {t(category)}
              </ChoiceCard>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <Label htmlFor="desc" className="font-display text-lg">{t('Beskriv problemet')}</Label>
          <p className="text-sm text-muted-foreground">
            <Link
              to="/blogg/beskriv-cykelfel-verkstad-mall"
              className="font-medium text-primary underline underline-offset-2 hover:text-primary/80"
            >
              {t('Mall: så beskriver du cykelfelet')}
            </Link>
          </p>
          <div className="rounded-2xl border border-border bg-muted/40 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <Lightbulb className="h-4 w-4 text-accent" />
              {t('Ju tydligare du beskriver, desto säkrare pris får du')}
            </p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              <li><strong>{t('Vad händer?')}</strong> {t('"Cykeln hoppar ur växeln när jag trampar hårt"')}</li>
              <li><strong>{t('När började det?')}</strong> {t('"Började efter en vurpa förra veckan"')}</li>
              <li><strong>{t('Ljud eller känsla?')}</strong> {t('"Gnisslar från frambromsen vid inbromsning"')}</li>
            </ul>
          </div>
          <div className="flex flex-wrap gap-2">
            {SYMPTOM_SUGGESTIONS.map((symptom) => (
              <button
                key={symptom}
                type="button"
                disabled={form.description.includes(symptom) || appendQuoteDetail(form.description, symptom + '.') === null}
                onClick={() => {
                  const next = appendQuoteDetail(form.description, symptom + '.')
                  if (next !== null) update('description', next)
                }}
                className="rounded-full border border-border bg-background px-3 py-1.5 text-xs font-medium transition hover:border-foreground hover:bg-muted disabled:opacity-50"
              >
                + {symptom}
              </button>
            ))}
          </div>
          <Textarea
            id="desc"
            {...validationProps('description')}
            rows={5}
            value={form.description}
            onChange={(event) => update('description', event.target.value)}
            placeholder={t('Exempel: Cykeln hoppar ur växeln när jag trampar hårt i uppförsbackar. Problemet började för några veckor sedan och har blivit värre. Det låter dessutom ett skrapande ljud från bakhjulet.')}
            maxLength={2000}
            className="rounded-xl border bg-card focus-visible:ring-accent"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className={form.description.trim().length >= 15 ? 'text-[hsl(var(--brand-mint))]' : ''}>
              {form.description.trim().length >= 15 ? t('✓ Tillräckligt – lägg gärna till mer') : t('Minst 15 tecken – tryck på förslagen ovan för snabbstart')}
            </span>
            <span>{form.description.length}/2000</span>
          </div>
          {help && (
            <div className="space-y-2 text-sm">
              {help.suggestion && (
                <button
                  type="button"
                  className="font-medium text-primary underline underline-offset-2"
                  onClick={() => update('repair_category', help.suggestion)}
                >
                  {t('Välj kategorin {category}', { category: t(help.suggestion) })}
                </button>
              )}
              {help.prompt && <p className="font-medium">{help.prompt}</p>}
              {help.choices.length > 0 && (
                <div role="group" aria-label={t('Lägg till i beskrivningen')} className="flex flex-wrap gap-2">
                  {help.choices.map(detail => (
                    <button
                      key={detail}
                      type="button"
                      className="rounded-xl border border-border bg-background px-3 py-2 text-left text-sm hover:border-foreground hover:bg-muted"
                      onClick={() => {
                        const next = appendQuoteDetail(form.description, detail)
                        if (next !== null) update('description', next)
                      }}
                    >
                      + {detail}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-muted-foreground rounded-xl bg-muted/50 border border-border px-3 py-2">
            {t('Offerten du får gäller det problem du beskriver här. Stämmer din beskrivning ska priset hålla.')}
          </p>
        </div>

        <div className="space-y-4 border-t border-dashed border-border pt-6">
          <StepLabel hint={t('En bild kan ge snabbare och mer träffsäkra prisförslag.')}>
            {t('Bilder')} <span className="font-normal text-sm text-muted-foreground">({t('valfritt')})</span>
          </StepLabel>
          <label className="group flex cursor-pointer items-center justify-center focus-within:ring-2 focus-within:ring-ring gap-3 rounded-2xl border border-dashed border-border bg-muted/40 p-6 transition hover:border-foreground hover:bg-muted">
            <span className="inline-flex items-center justify-center rounded-xl bg-background p-2.5 shadow-sm transition group-hover:scale-110">
              <Camera className="h-5 w-5 text-primary" />
            </span>
            <span className="text-sm font-medium">
              {files.length ? t('Lägg till fler bilder ({count} valda)', { count: files.length }) : t('Välj upp till fyra bilder')}
            </span>
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={onFiles} />
          </label>
          {imagePreviews.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {imagePreviews.map(({ file, url }) => (
                <motion.div
                  key={`${file.name}-${file.lastModified}-${file.size}`}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="relative aspect-square overflow-hidden rounded-xl border border-border"
                >
                  <img src={url} alt={t('Förhandsvisning av vald cykelbild')} className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => onRemoveFile(file)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-background/95 p-1.5 shadow transition hover:scale-110 hover:bg-destructive hover:text-destructive-foreground"
                    aria-label={t('Ta bort {name}', { name: file.name })}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    )
  }

  if (step === 2) {
    return (
      <motion.div key="step-2" {...stepTransition} className="space-y-6">
        <div className="space-y-4">
          <Label htmlFor="request-city" className="font-display text-xl">{t('Vilken stad finns cykeln i?')}</Label>
          <select
            id="request-city"
            value={form.city}
            {...validationProps('city')}
            onChange={event => { if (isCykelCity(event.target.value)) update('city', event.target.value) }}
            className="block min-h-12 w-full rounded-xl border border-input bg-card px-4 text-base"
          >
            <option value="" disabled>{t('Välj stad')}</option>
            {SERVICE_CITIES.map(city => <option key={city.slug} value={city.name}>{city.name}</option>)}
          </select>
          <p className="text-sm text-muted-foreground">{t('Ärendet matchas endast med verkstäder i den valda staden.')}</p>
        </div>

        <div className="space-y-4">
          <StepLabel>{t('När behöver du hjälp?')}</StepLabel>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {URGENCY_OPTIONS.map((urgency) => (
              <ChoiceCard
                id={urgency === URGENCY_OPTIONS[0] ? 'urgency-first' : undefined}
                key={urgency.value}
                compact
                selected={form.urgency === urgency.value}
                onClick={() => update('urgency', urgency.value)}
                icon={URGENCY_ICONS[urgency.value]}
              >
                {t(urgency.label)}
              </ChoiceCard>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="area">{t('Område')} <span className="font-normal text-muted-foreground">({t('valfritt')})</span></Label>
            <Input
              id="area"
              {...validationProps('area')}
              maxLength={80}
              value={form.area}
              onChange={(event) => update('area', event.target.value)}
              placeholder={selectedCity?.exampleArea || t('t.ex. område eller stadsdel')}
              className="rounded-xl border bg-card"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="postcode">{t('Postnummer')} <span className="font-normal text-muted-foreground">({t('valfritt')})</span></Label>
            <Input
              id="postcode"
              {...validationProps('postcode')}
              maxLength={10}
              inputMode="numeric"
              autoComplete="postal-code"
              value={form.postcode}
              onChange={(event) => update('postcode', event.target.value)}
              placeholder={t('Exempel: 583 30')}
              className="rounded-xl border bg-card"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-dashed border-border pt-6">
          <StepLabel>{t('Hur får verkstaden tag i cykeln?')}</StepLabel>
          {([
            ['can_drop_off', 'drop', t('Jag kan lämna in cykeln på verkstaden')],
            ['wants_pickup', 'pick', t('Jag vill helst att verkstaden hämtar cykeln')],
          ] as const).map(([field, id, label]) => (
            <label key={field} className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-4 text-sm font-medium ${form[field] ? 'border-foreground bg-primary/5' : 'border-border'}`}>
              <input type="checkbox" id={id} className="h-5 w-5 accent-primary" checked={form[field]}
                onChange={event => update(field, event.target.checked)} {...validationProps(field)} />
              {label}
            </label>
          ))}
          {!form.can_drop_off && !form.wants_pickup && (
            <p className="text-sm text-destructive font-medium">{t('Välj minst ett av alternativen ovan.')}</p>
          )}
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div key="step-3" {...stepTransition} className="space-y-6">
      <div className="rounded-2xl bg-primary p-5 text-primary-foreground">
        <div className="text-xs uppercase tracking-[0.15em] text-primary-foreground/75 font-semibold mb-3">{t('Din förfrågan')}</div>
        <div className="grid sm:grid-cols-3 gap-3">
          {[
            { label: t('Cykel'), value: t(form.bike_type), icon: BIKE_TYPE_ICONS[form.bike_type] || Bike, step: 0 },
            { label: t('Problem'), value: t(form.repair_category), icon: REPAIR_CATEGORY_ICONS[form.repair_category] || Wrench, step: 1 },
            { label: t('Stad'), value: form.city, icon: MapPin, step: 2 },
          ].map(({ label, value, icon: Icon, step: targetStep }) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(targetStep)}
              className="group rounded-xl bg-primary-foreground/10 p-3 text-left transition hover:bg-primary-foreground/20"
            >
              <span className="flex items-center gap-2 text-xs text-primary-foreground/75">
                <Icon className="h-3.5 w-3.5" /> {label}
              </span>
              <span className="mt-1 block font-medium leading-snug group-hover:underline">{value}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">{t('Text till verkstaden')}</span>
            <button type="button" className="underline underline-offset-2" onClick={() => setStep(1)}>
              {t('Ändra beskrivning')}
            </button>
          </div>
          <p className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{form.description.trim()}</p>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">{t('Namn')}</Label>
          <Input
            id="name"
            {...validationProps('customer_name')}
            required
            maxLength={80}
            autoComplete="name"
            value={form.customer_name}
            onChange={(event) => update('customer_name', event.target.value)}
            placeholder={t('Ditt namn')}
            className="rounded-xl border bg-card"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">{t('Mobilnummer')}</Label>
          <Input
            id="phone"
            {...validationProps('customer_phone')}
            required
            maxLength={40}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={form.customer_phone}
            onChange={(event) => update('customer_phone', event.target.value)}
            placeholder={t('070–123 45 67')}
            className="rounded-xl border bg-card"
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{t('E-post')}</Label>
        <Input
          id="email"
          {...validationProps('customer_email')}
          required
          maxLength={160}
          type="email"
          inputMode="email"
          autoComplete="email"
          value={form.customer_email}
          onChange={(event) => update('customer_email', event.target.value)}
          placeholder={t('din@epost.se')}
          className="rounded-xl border bg-card"
        />
        <p className="text-xs text-muted-foreground">{t('Vi mejlar en personlig länk där du ser och jämför svaren.')}</p>
      </div>

      <CustomerTerms accepted={form.consent} onAccept={(value) => update('consent', value)} />

      <div className="flex items-center gap-3">
        <Checkbox
          id="reminder-opt-in"
          checked={form.reminder_opt_in}
          onCheckedChange={(checked) => update('reminder_opt_in', checked === true)}
        />
        <label htmlFor="reminder-opt-in" className="text-sm text-foreground cursor-pointer">
          {t('Påminn mig när det är dags för service igen (frivilligt – max ett mejl per säsong, avsluta när du vill)')}
        </label>
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {t('Verkstäderna ser felbeskrivningen. Dina kontaktuppgifter blir tillgängliga för den verkstad du väljer när uppdraget aktiverats. Läs mer i')}{' '}
        <a href="/integritetspolicy" target="_blank" rel="noreferrer" className="underline font-medium">{t('integritetspolicyn')}</a>.
      </p>

      <div className="border-t border-dashed border-border pt-6">
        <p className="text-sm font-medium mb-3">{t('Säkerhetskontroll')}</p>
        <Turnstile onVerify={onTurnstileVerify} onExpire={onTurnstileExpire} resetKey={turnstileResetKey} />
      </div>
      <p className="text-xs text-center text-muted-foreground">
        {t('Det kostar ingenting och du förbinder dig inte att välja någon verkstad.')}
      </p>
    </motion.div>
  )
}

export default BikeRequestStepContent
