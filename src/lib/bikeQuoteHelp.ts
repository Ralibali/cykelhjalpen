import type { REPAIR_CATEGORIES } from './bikeRequestForm'
import type { TFunction } from './interpolate'

type Category = typeof REPAIR_CATEGORIES[number]

// Only suggest an existing category. A mention is not a diagnosis.
const topics: [Category, RegExp][] = [
  ['Punktering / däckbyte', /punktering|punkterat|punka\b|däck|slangbyte|tappar luft|läcker luft|punctur|flat (tyre|tire)|\btyre|\btire\b|losing air/iu],
  ['Bromsar', /broms|brak(e|ing)/iu],
  ['Växlar / kedja', /växl|kedj|kassett|chain|gear|shifting|derailleur/iu],
  ['Elcykel-problem', /batteri|motorn?\b|assistans|laddar inte|felkod|battery|error code|assistance|won['’]t charge|not charging/iu],
  ['Hjul / ekrar', /ekrar|\beker|fälg|hjul\w* (vinglar|skev|vobblar|är skevt|behöver riktas)|broken spoke|spokes|wobbly wheel|wheel wobbl/iu],
  ['Lyse / elektronik', /\blyse(t)?\b|lamp(a|or)|lykt(a|or)|headlight|tail light|lights?\b/iu],
  ['Service / genomgång', /service|genomgång|tune[- ]?up/iu],
]

export function appendQuoteDetail(description: string, detail: string): string | null {
  if (description.toLowerCase().includes(detail.toLowerCase())) return null
  const next = description + (description && !description.endsWith('\n') ? '\n' : '') + detail
  return next.length <= 2000 ? next : null
}

export function bikeQuoteHelp(description: string, selected: string, t: TFunction) {
  const text = description.trim()
  if (!text) return null

  const matches = topics.filter(([, pattern]) => pattern.test(text))
  const negated = /\b(?:ingen|inget|inga|utan|inte)\s+(?:problem med |fel på )?(?:broms|punktering|växl|däck|kedj|batteri)|\bno (?:problem with |issue with )?(?:brake|flat tire|gear|chain)/iu.test(text)
  const inferred = matches.length === 1 && !negated ? matches[0][0] : null
  const specific = Boolean(selected) && selected !== 'Annat'
  const suggestion = specific ? null : inferred
  const topic = specific ? selected : inferred
  const details: string[] = []
  let prompt = ''
  if (topic === 'Bromsar' || topic === 'Punktering / däckbyte' || topic === 'Hjul / ekrar') {
    if (!/(?:fram|bak)(?:hjul|däck|broms|\b)|båda|\bfront|\brear|back wheel|\bboth/iu.test(text)) {
      const brakes = topic === 'Bromsar'
      prompt = brakes ? t('Vilken broms gäller det?') : t('Vilket hjul gäller det?')
      details.push(...(brakes
        ? [t('Det gäller frambromsen.'), t('Det gäller bakbromsen.'), t('Det gäller båda bromsarna.')]
        : [t('Det gäller framhjulet.'), t('Det gäller bakhjulet.'), t('Det gäller båda hjulen.')]))
    } else if (topic === 'Punktering / däckbyte' && !/\d{2}\s?[-×x]\s?\d{2,3}|tum|inch/iu.test(text)) {
      prompt = t('Skriv gärna måttet på däcksidan om du kan se det.')
    }
  } else if (topic === 'Växlar / kedja') {
    if (!/tramp|belast|uppför|under load|pedal|uphill|växling|when shifting/iu.test(text)) {
      prompt = t('När märker du problemet?')
      details.push(t('Det händer vid växling.'), t('Det händer när jag trampar hårt.'))
    }
  } else if (topic === 'Elcykel-problem') {
    prompt = t('Ange gärna märke, modell och eventuell felkod i beskrivningen.')
  } else if (topic === 'Lyse / elektronik') {
    prompt = t('Beskriv gärna vilken lampa det gäller och hur den får ström.')
  } else if (topic === 'Service / genomgång') {
    prompt = t('Skriv gärna vad du vill få kontrollerat vid servicen.')
  }

  const price = topic === 'Elcykel-problem'
    ? t('Vad kostar felsökningen och ingår den i priset vid reparation?')
    : t('Vad blir totalpriset inklusive arbete och delar?')
  const askPrice = !/totalpris|kostar felsökning|total cost|total price|diagnostic fee/iu.test(text)
  const choices = [...details, ...(askPrice ? [price] : [])]
    .filter(detail => appendQuoteDetail(description, detail) !== null)
  return suggestion || prompt || choices.length ? { suggestion, prompt, choices } : null
}
