import type { TFunction } from './i18n'

type Price = { estimated_price_min: number | null; estimated_price_max: number | null }

export function formatQuotePrice({ estimated_price_min: min, estimated_price_max: max }: Price, t: TFunction) {
  if (min != null && max != null) {
    return min === max ? t('{price} kr', { price: min }) : t('{min}–{max} kr', { min, max })
  }
  if (min != null) return t('Från {price} kr', { price: min })
  if (max != null) return t('Högst {price} kr', { price: max })
  return t('Pris ej angivet')
}
