import { describe, expect, it } from 'vitest'
import { EN_WIZARD } from '@/locales/en/wizard'
import { appendQuoteDetail, bikeQuoteHelp } from './bikeQuoteHelp'

const sv = (key: string) => key
const en = (key: string) => EN_WIZARD[key]

describe('bikeQuoteHelp', () => {
  it.each([
    ['Bromsarna tar dåligt', 'Bromsar'],
    ['Hjulet vinglar', 'Hjul / ekrar'],
    ['En eker har gått av på framhjulet.', 'Hjul / ekrar'],
    ['Framhjulet behöver riktas.', 'Hjul / ekrar'],
    ['Punktering', 'Punktering / däckbyte'],
    ['Min kedja hoppar av', 'Växlar / kedja'],
    ['Kedjan hoppar av när jag trampar', 'Växlar / kedja'],
    ['Växlarna går trögt', 'Växlar / kedja'],
    ['Startar inte / laddar inte (el)', 'Elcykel-problem'],
    ['Batteriet tar inte laddning', 'Elcykel-problem'],
    ['Lampan är trasig', 'Lyse / elektronik'],
    ['Cykeln behöver service', 'Service / genomgång'],
  ])('föreslår en befintlig kategori för %s', (text, category) => {
    expect(bikeQuoteHelp(text, '', sv)?.suggestion).toBe(category)
  })

  it('ger inga råd när fältet är tomt', () => {
    expect(bikeQuoteHelp('  ', 'Bromsar', sv)).toBeNull()
  })

  it.each(['Både kedjan och bromsarna', 'Det är ingen punktering', 'Inga fel på bromsarna', 'Inga särskilda önskemål'])(
    'undviker osäkra kategorier för %s', text => {
      expect(bikeQuoteHelp(text, '', sv)?.suggestion).toBeNull()
    },
  )

  it('respekterar ett redan valt problem', () => {
    const help = bikeQuoteHelp('Cykeln fick service i fjol', 'Bromsar', sv)
    expect(help?.suggestion).toBeNull()
    expect(help?.prompt).toContain('broms')
  })

  it('går från hjul till däckmått och frågar inte om redan angivna uppgifter', () => {
    const first = bikeQuoteHelp('Punktering', 'Annat', sv)
    expect(first?.prompt).toContain('hjul')
    const second = bikeQuoteHelp('Punktering på bakhjulet', 'Annat', sv)
    expect(second?.prompt).toContain('måttet')
    expect(bikeQuoteHelp('Punktering på bakhjulet 37-622', 'Annat', sv)?.prompt).toBe('')
  })

  it('skiljer på begäran om felsökningspris och totalpris', () => {
    const description = 'Min elcykel laddar inte.'
    const help = bikeQuoteHelp(description, '', sv)
    expect(help?.choices).toHaveLength(1)
    expect(help?.choices[0]).toContain('felsökning')
    expect(bikeQuoteHelp(description + ' ' + help?.choices[0], '', sv)?.choices).toEqual([])
  })

  it('lägger till en rad utan att ändra användarens text eller göra dubbletter', () => {
    expect(appendQuoteDetail('Original  ', 'Detalj')).toBe('Original  \nDetalj')
    expect(appendQuoteDetail('Original\n', 'Detalj')).toBe('Original\nDetalj')
    expect(appendQuoteDetail('Original\nDetalj', 'detalj')).toBeNull()
  })

  it('accepterar exakt 2 000 tecken och kapar aldrig text', () => {
    expect(appendQuoteDetail('a'.repeat(1998), 'b')).toHaveLength(2000)
    expect(appendQuoteDetail('a'.repeat(1999), 'b')).toBeNull()
    expect(bikeQuoteHelp('a'.repeat(1999), '', sv)).toBeNull()
  })

  it('stödjer engelska ledtexter och val', () => {
    const help = bikeQuoteHelp('Flat tire', '', en)
    expect(help?.prompt).toBe('Which wheel is affected?')
    expect(help?.choices).toContain('The rear wheel is affected.')
    expect(help?.choices).toContain('What is the total cost including labor and parts?')
    expect(bikeQuoteHelp('My brakes squeak', '', en)?.prompt).toBe('Which brake is affected?')
    expect(bikeQuoteHelp('My chain slips when shifting gears', '', en)?.prompt).toBe('')
  })
})
