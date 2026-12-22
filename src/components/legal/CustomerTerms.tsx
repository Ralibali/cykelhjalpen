import { useState } from 'react'
import { useT } from '@/lib/i18n'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Checkbox } from '@/components/ui/checkbox'
import { AlertTriangle, Shield, FileText, Scale } from 'lucide-react'

interface CustomerTermsProps {
  onAccept: (accepted: boolean) => void
  accepted: boolean
}

export function CustomerTerms({ onAccept, accepted }: CustomerTermsProps) {
  const t = useT()
  const [open, setOpen] = useState(false)

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <Shield className="h-5 w-5 text-blue-600 mt-0.5 shrink-0" />
        <div className="text-sm text-blue-800">
          <p className="font-medium">{t('Dina rättigheter som kund')}</p>
          <p className="mt-1">
            {t('Cykelhjälpen förmedlar kontakt mellan dig och verkstäder. Vi är inte part i det avtal som sedan sluts mellan dig och verkstaden.')}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Checkbox
          id="customer-terms"
          checked={accepted}
          onCheckedChange={(checked) => onAccept(checked === true)}
        />
        <label htmlFor="customer-terms" className="text-sm text-gray-700 cursor-pointer">
          {t('Jag har läst och godkänner')}{' '}
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-blue-600 underline hover:text-blue-800 font-medium"
          >
            {t('användarvillkoren och offertvillkoren')}
          </button>
        </label>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-gray-700" />
                <h2 className="text-lg font-semibold text-gray-900">{t('Användarvillkor för kunder')}</h2>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="text-gray-400 hover:text-gray-600">
                ✕
              </button>
            </div>

            <ScrollArea className="flex-1 p-6">
              <div className="space-y-6 text-sm text-gray-700">
                <section>
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <Scale className="h-4 w-4" />
                    {t('1. Om Cykelhjälpen')}
                  </h3>
                  <p className="mt-2">
                    {t('Aurora Media AB (org.nr 559272-0220) driver Cykelhjälpen, en digital plattform som förmedlar kontakt mellan cykelägare (”Kunden”) och cykelverkstäder (”Verkstaden”). Vi är inte part i det avtal som sluts mellan Kunden och Verkstaden. Vår roll är enbart att förmedla kontakten och hantera betalning för lead-credits.')}
                  </p>
                </section>

                <section>
                  <h3 className="font-semibold text-gray-900 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    {t('2. Offerten gäller det problem du beskriver')}
                  </h3>
                  <p className="mt-2">
                    {t('Enligt Cykelhjälpens regler ska verkstaden hålla priset om din beskrivning stämmer. Ett nytt pris får bara föreslås om felet är ett annat eller mer omfattande. Det kan till exempel bero på följande.')}
                  </p>
                  <ul className="list-disc ml-5 mt-2 space-y-1">
                    <li>{t('Dolda fel som inte framgått av din beskrivning')}</li>
                    <li>{t('Större skadeomfattning än vad som beskrivits')}</li>
                    <li>{t('Felaktig eller ofullständig information i förfrågan')}</li>
                  </ul>
                  <p className="mt-2">
                    {t('Du ansvarar själv för att beskriva felet så noggrant och sanningsenligt du kan. En tydlig beskrivning ger ett pris du kan lita på.')}
                  </p>
                  <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
                    <p className="text-amber-800">
                      {t('Enligt våra regler ska verkstaden förklara ett nytt pris och få ditt godkännande innan arbetet börjar eller utökas. I vissa fall måste verkstaden utföra brådskande tilläggsarbete för att undvika allvarlig skada även om den inte får tag på dig. Se 8 och 38 §§ konsumenttjänstlagen.')}
                    </p>
                  </div>
                </section>

                <section>
                  <h3 className="font-semibold text-gray-900">{t('3. Dina rättigheter enligt svensk lag')}</h3>
                  <ul className="list-disc ml-5 mt-2 space-y-1">
                    <li><strong>{t('Rätt till tydlig prisinformation:')}</strong> {t('Verkstaden ska ange pris inklusive moms.')}</li>
                    <li><strong>{t('Rätt att avböja:')}</strong> {t('Du kan tacka nej till ett nytt prisförslag. Det kan ändå finnas en kostnad för arbete som redan utförts.')}</li>
                    <li><strong>{t('Reklamationsrätt:')}</strong> {t('Meddela verkstaden inom skälig tid om du upptäcker ett fel. För en cykelreparation ska du normalt reklamera senast tre år efter avslutat uppdrag. Vid ett separat varuköp ansvarar säljaren normalt för ursprungliga fel som visar sig inom tre år från leveransen.')}</li>
                    <li><strong>{t('Ångerrätt:')}</strong> {t('När du ingår ett distansavtal om reparation har du normalt 14 dagars ångerrätt från avtalsdagen. Hur avtalet ingås är avgörande. Att verkstaden hämtar cykeln räcker inte. Rätten kan upphöra när reparationen är klar om du uttryckligen samtyckt till att arbetet börjar och godtagit att ångerrätten då upphör. Särskilda undantag gäller vid vissa reparationsbesök.')}</li>
                    <li><strong>{t('GDPR:')}</strong> {t('Dina personuppgifter hanteras enligt dataskyddsförordningen. Se vår integritetspolicy.')}</li>
                  </ul>
                </section>

                <section>
                  <h3 className="font-semibold text-gray-900">{t('4. Betalning till verkstaden')}</h3>
                  <p className="mt-2">
                    {t('All betalning för reparationer sker direkt till verkstaden, inte till Cykelhjälpen. Cykelhjälpen tar endast betalt av verkstaden för lead-credits (förmedlingsavgift). Vi ansvarar inte för verkstadens arbete, garantier eller återbetalningar.')}
                  </p>
                </section>

                <section>
                  <h3 className="font-semibold text-gray-900">{t('5. Ansvarsfriskrivning')}</h3>
                  <p className="mt-2">
                    {t('Cykelhjälpen är enbart en förmedlare. Eftersom vi inte är part i avtalet mellan dig och verkstaden tar vi inte ansvar för följande.')}
                  </p>
                  <ul className="list-disc ml-5 mt-2 space-y-1">
                    <li>{t('Offerters eller prisers riktighet, verkstadens arbete, kvalitet eller garantier')}</li>
                    <li>{t('Skador på cykel, egendom eller person till följd av verkstadens arbete')}</li>
                    <li>{t('Att någon offert alls lämnas, eller att ett ärende leder till ett färdigt jobb')}</li>
                    <li>{t('Tvister, reklamationer eller återbetalningar mellan dig och verkstaden')}</li>
                    <li>{t('Verkstadens tillgänglighet, svarstider eller uteblivna svar')}</li>
                    <li>{t('Indirekta skador eller utebliven vinst')}</li>
                  </ul>
                  <p className="mt-2">
                    {t('Alla frågor om pris, arbete och garanti hanteras direkt mellan dig och verkstaden.')}
                  </p>
                </section>

                <section>
                  <h3 className="font-semibold text-gray-900">{t('6. Tvister')}</h3>
                  <p className="mt-2">
                    {t('Om du vill klaga på verkstaden bör du först kontakta den direkt. Om ni inte kommer överens kan du i vissa fall anmäla tvisten till Allmänna reklamationsnämnden (ARN). Konsumentverket ger vägledning. Tvist med Cykelhjälpen ska i första hand lösas genom förhandling, i andra hand vid allmän domstol enligt svensk rätt.')}
                  </p>
                </section>

                <p className="text-xs text-gray-500 pt-4 border-t border-gray-200">
                  {t('Senast uppdaterad den 22 december 2026. Vid ändringar meddelas du via e-post.')}
                </p>
              </div>
            </ScrollArea>

            <div className="p-6 border-t border-gray-200 flex justify-end">
              <button type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-gray-800"
              >
                {t('Jag har läst villkoren')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
