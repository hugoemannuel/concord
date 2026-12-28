import { filterSections, groupedSections, SETTINGS_SECTIONS } from './settingsNav'

const ids = (query: string): string[] => filterSections(query).map((s) => s.id)

describe('busca das configurações', () => {
  it('sem busca mostra tudo', () => {
    expect(filterSections('  ')).toHaveLength(SETTINGS_SECTIONS.length)
  })

  it('acha pelo nome da seção e pelo que tem dentro', () => {
    expect(ids('perfis')).toEqual(['profiles'])
    expect(ids('voz')).toEqual(['voice'])
    expect(ids('pacote de sons')).toEqual(['notifications'])
    expect(ids('modo escuro')).toEqual(['appearance'])
    expect(ids('spotify')).toEqual(['activity'])
    expect(ids('conectar ia')).toEqual(['ia'])
    expect(ids('excluir conta')).toEqual(['account'])
  })

  it('ignora acento e maiúscula', () => {
    expect(ids('NOTIFICACAO')).toEqual(['notifications'])
    expect(ids('atualizacao')).toEqual(['app'])
    expect(ids('INVISIVEL')).toEqual(['profiles'])
  })

  it('sem resultado', () => {
    expect(ids('xyz')).toEqual([])
    expect(groupedSections(new Set(), 'xyz')).toEqual([])
  })
})

describe('grupos', () => {
  it('escondida não aparece nem pela busca; grupo vazio some', () => {
    expect(groupedSections(new Set(['creditos']), 'saldo')).toEqual([])
    expect(groupedSections(new Set(), 'saldo').map((g) => g.id)).toEqual(['user'])
    expect(groupedSections().map((g) => g.id)).toEqual(['user', 'app'])
  })
})
