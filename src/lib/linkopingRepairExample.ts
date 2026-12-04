import { requestPath } from './cykelCities'

export const linkopingRepairExample = {
  heading: 'Så kan du beskriva en punktering i Linköping',
  body: 'Exempel på en förfrågan: ”Jag har en vanlig stadscykel i Ryd. Bakdäcket tappar luften samma kväll som jag pumpar det. På däcksidan står 37-622. Jag kan lämna cykeln efter kl. 16.” Skriv det du själv har sett och ange däckmåttet om du hittar det.',
  pickup: 'Behöver du hämtning? Ange området där cykeln står och välj hämtning i formuläret. Verkstaden behöver bekräfta om den kan hämta cykeln, när det går och vad det kostar.',
  label: 'Skicka en förfrågan om punktering i Linköping',
  href: requestPath({ city: 'Linköping', problem: 'Punktering / däckbyte' }),
}
