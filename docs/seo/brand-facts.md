# Cykelhjälpen: fakta för publika sidor och söksvar

Kontrollerat mot koden 2026-12-10. Basversion: `c9243e31af5d94a361fb095b801080fa3ff3bd14`.
Detta är ett redaktionellt underlag. Det ersätter inte kontroll av aktuell drift, verkstadskapacitet eller priskonfiguration.

## Verifierat i koden

| Uppgift | Underlag |
| --- | --- |
| Kanonisk webbplats: `https://cykelhjalpen.se` | [SEO-origin](../../src/lib/seoStaticBase.ts) |
| Cykelhjälpen drivs av Aurora Media AB i Linköping. | [Gemensamma företagsuppgifter](../../src/lib/honestTrust.ts) |
| Det är gratis för cyklisten att skicka ett ärende och välja ett svar. Konto krävs inte. | [Vanliga frågor](../../src/lib/cykelHomeFaqs.ts) |
| Högst tre verkstäder kan svara på ett ärende. Faktiskt antal svar och svarstid beror på kapacitet. | [Vanliga frågor](../../src/lib/cykelHomeFaqs.ts), [förrenderad text](../../src/lib/seoStaticV5.ts) |
| Registrering och offerter har ingen månadsavgift. Den fasta avgiften i koden är 50 kr exkl. moms när kunden väljer verkstadens offert; de två första vinsterna är gratis. | [Pris](../../src/lib/pricing.ts), [gemensamma villkor](../../src/lib/honestTrust.ts) |
| V2 kan läsa en aktiv prisrad från databasen. Kodens reservvärde är 50 kr exkl. moms och två fria vinster. | [V2-priskälla](../../src/lib/v2/pricing.ts) |
| Formulären accepterar elva städer. Redaktionella stadsguider finns för Linköping, Norrköping, Uppsala och Lund. Detta bevisar inte att en verkstad har ledig kapacitet i varje stad. | [Formulärens städer](../../supabase/functions/_shared/service-cities.ts), [guidernas städer](../../src/lib/cykelCities.ts) |

## Frågor och befintliga vägar vidare

| Besökarens fråga | Sida och nästa steg |
| --- | --- |
| Hur hittar jag en verkstad som kan ta jobbet? | `/` → `/skicka-arende`; välj stad och beskriv felet. |
| Vad kostar reparationen? | Ett faktiskt verkstadssvar avgör pris och omfattning. Sajten ska inte presentera exempelpriser som verkliga offerter. |
| Vad kostar det att vara med som verkstad? | `/for-cykelverkstader` → `/registrera/verkstad`. |
| Får jag garanterat tre svar? | Nej. Beskriv gränsen som **upp till tre**, tillsammans med kapacitetsförbehållet. |

## Bedömning 2026-12-10

Startsida, verkstadssida och deras engelska versioner använder redan tydliga pris- och kapacitetsuppgifter i [SEO-underlaget](../../src/lib/seoStaticV5.ts). Denna ändring lägger därför inte till en ny publik faktasida eller ett parallellt erbjudande.

Det finns redan öppna förslag för Lundsidan ([PR 53](https://github.com/Ralibali/cykelhjalpen/pull/53)) och lokala guider/svar inom 48 timmar ([PR 58](https://github.com/Ralibali/cykelhjalpen/pull/58)). Granska dem före nytt arbete på samma sidor.

## Nästa datapunkt

Följ hur många godkända ärenden i respektive stad som får minst ett relevant svar inom 48 timmar. Ge varje ärende en full observationsperiod och räkna det en gång. Använd det befintliga mätförslaget i PR 58 före en ny lösning. Först därefter kan vi belägga uppgifter om lokal svarsfrekvens.

Koppla sedan vald verkstad till besökarens ingångssida, med befintligt samtycke och utan att lägga kontaktuppgifter i analysen. Se [mätning](../analytics-ga4.md) och [händelser](../../src/hooks/usePageTracking.ts). Publicera inga kunduppgifter eller privata trafikrapporter i detta dokument.
