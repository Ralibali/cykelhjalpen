const resources = {
  Centrum: {
    sv: ['Låna verktyg på Cykelköket', 'På Skepparegatan 50 kan du använda Cykelkökets verktyg och laga cykeln tillsammans med andra. Du gör arbetet själv. Kontrollera nästa öppettillfälle hos Cykelfrämjandet innan du går dit.'],
    en: ['Borrow tools at Cykelköket', 'At Skepparegatan 50 you can use the community workshop’s tools and repair your bike alongside other cyclists. You do the work yourself. Check the next opening time with Cykelfrämjandet before visiting.'],
    label: 'Cykelfrämjandet – Cykelköket',
    href: 'https://cykelframjandet.se/ostergotlandskretsen/2025/01/01/cykelkoket-i-norrkoping/',
  },
  Hageby: {
    sv: ['Lämna in cykeln i Ljura', 'Från Hageby är Ljura ett alternativ om du vill lämna in cykeln själv. På Albrektsvägen 75 tar Ljura Cykel bland annat emot cyklar för justering av växlar och mekaniska bromsar. Kontakta butiken direkt för tider och kostnad.'],
    en: ['Drop off a bike in Ljura', 'If you are coming from Hageby, Ljura Cykel at Albrektsvägen 75 is an option for a drop-off. Their services include adjusting gears and mechanical brakes. Contact the shop directly for availability and pricing.'],
    label: 'Ljura Cykel',
    href: 'https://ljuracykel.se/',
  },
  Kneippen: {
    sv: ['Boka hämtning av en cykel som inte går att leda', 'Skarphagens Cykel erbjuder hämtning och återlämning i Norrköping. Om cykeln står i Kneippen kan du kontakta verkstaden direkt med adress, cykeltyp och om ett hjul har låst sig. Be om både transportkostnad och tid för återlämning.'],
    en: ['Arrange collection if the bike will not roll', 'Skarphagens Cykel offers collection and return in Norrköping. For a bike in Kneippen, contact the shop directly with the address, bike type and whether either wheel is locked. Ask for the transport charge and the return time.'],
    label: 'Skarphagens Cykel – verkstad',
    href: 'https://www.skarphagenscykel.se/Verkstad',
  },
  Vilbergen: {
    sv: ['Luftpump vid Vrinnevisjukhuset', 'På väg mellan Vilbergen och Vrinnevisjukhuset finns en luftpump utanför sjukhusentrén Blå porten. Om däcket tappar luft direkt efter pumpning, ange vilket hjul det gäller när du ber om verkstadshjälp.'],
    en: ['Air pump at Vrinnevisjukhuset', 'If you are travelling between Vilbergen and Vrinnevisjukhuset, there is an air pump outside the hospital entrance marked Blå porten. If the tyre deflates immediately, tell the repair shop which wheel is affected.'],
    label: '1177 – Vrinnevisjukhuset',
    href: 'https://www.1177.se/hitta-vard/kontaktkort/Vrinnevisjukhuset-i-Norrkoping/',
  },
  Ingelsta: {
    sv: ['Elcykel eller lådcykel på Koppargatan', 'Norrköpings Cykel & Motorcentrum på Koppargatan 6 tar emot både elcyklar och lådcyklar. Verkstaden erbjuder bokning via telefon eller mejl och går igenom cykeln med dig vid inlämning. Fråga om de kan serva ditt motorsystem innan du transporterar cykeln.'],
    en: ['E-bike or cargo bike repairs on Koppargatan', 'Norrköpings Cykel & Motorcentrum at Koppargatan 6 handles both e-bikes and cargo bikes. Book directly by phone or email. The shop inspects the bike with you at drop-off. Check that it can service your motor system before arranging transport.'],
    label: 'Norrköpings Cykel & Motorcentrum',
    href: 'https://www.norrkopings-cykel.se/verkstad',
  },
} as const

export function norrkopingDistrictResource(district: string, english: boolean) {
  if (!Object.prototype.hasOwnProperty.call(resources, district)) return undefined
  const resource = resources[district as keyof typeof resources]
  const [h2, body] = resource[english ? 'en' : 'sv']
  return { section: { h2, body }, source: { label: resource.label, href: resource.href } }
}
