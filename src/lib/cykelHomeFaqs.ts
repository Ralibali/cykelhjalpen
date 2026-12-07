import { interpolate, type TFunction } from './interpolate'
import { LEAD_FEE_KR } from './pricing'

// feeKr defaults to the pinned live constant (50 kr) so static/prerender
// exports stay correct; the component passes the canonical v2 pricing value.
export const buildCykelHomeFaqs = (t: TFunction = interpolate, feeKr: string | number = LEAD_FEE_KR) => [
  { q: t('Vad kostar det att skicka en förfrågan?'), a: t('Det är helt gratis för dig som cyklist. Du förbinder dig inte att välja någon av verkstäderna som svarar.') },
  { q: t('Vilka städer finns Cykelhjälpen i?'), a: t('Alla städer där du kan skicka ett ärende finns i formuläret. Vi har lokala guider för Linköping, Norrköping, Uppsala och Lund. Svar beror på vilka verkstäder som kan ta jobbet.') },
  { q: t('Hur snabbt får jag svar?'), a: t('Svarstiden beror på stad, säsong, typ av reparation och vilka verkstäder som har kapacitet. Du får ett mejl när ett nytt prisförslag finns.') },
  { q: t('Måste jag lämna in cykeln själv?'), a: t('Inte alltid. En del verkstäder kan erbjuda hämtning. Markera önskemålet i formuläret så ser verkstäderna det.') },
  { q: t('Hur väljs verkstäderna ut?'), a: t('Verkstäder granskas manuellt innan de kan ta emot ärenden och lämna prisförslag.') },
  { q: t('Vad kostar det för verkstaden att lämna offert?'), a: t('Ingenting. Det är helt gratis att svara på ett ärende. Verkstaden betalar {fee} kronor exklusive moms först när du väljer deras offert som vinnare – vinner de inte kostar det inget.', { fee: feeKr }) },
  { q: t('Vad händer när jag väljer en vinnare?'), a: t('Du väljer den offert du gillar bäst. Då får du verkstadens kontaktuppgifter och verkstaden får ditt ärende – först i det läget dras avgiften från verkstaden. Du betalar fortfarande ingenting till Cykelhjälpen.') },
  { q: t('Hur många svar kan jag få?'), a: t('Upp till tre verkstäder kan skicka prisförslag på samma ärende. När tre svar kommit in stängs ärendet för fler svar, så att du får ett tydligt urval att jämföra utan att behöva sålla bland tiotals offerter.') },
  { q: t('Vad händer om ingen verkstad svarar?'), a: t('Då kostar det dig ingenting och du kan skicka in ärendet igen eller justera beskrivningen. Vi hör av oss via mejl om ärendet blir liggande utan svar.') },
]
