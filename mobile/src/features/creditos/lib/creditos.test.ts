import { entryDate, entryLabel, formatPontos, peerName, pontosNumero, sectionVisible, signedPontos } from './creditos'

const entry = (over = {}) => ({ id: 1, kind: 'recarga' as const, amount_cents: 1000, method: 'pix', description: '', created_at: '2026-12-06T15:04:00', ...over })

describe('creditos', () => {
  it('formata pontos sem Intl (os mesmos do desktop)', () => {
    expect(pontosNumero(11258)).toBe('112,58')
    expect(pontosNumero(100000)).toBe('1.000')
    expect(pontosNumero(350)).toBe('3,5')
    expect(pontosNumero(-1000)).toBe('\u221210')
    expect(formatPontos(100)).toBe('1 ponto')
    expect(formatPontos(0)).toBe('0 pontos')
    expect(signedPontos(2500)).toBe('+25 pontos')
    expect(signedPontos(-100)).toBe('\u22121 ponto')
  })
  it('descrição de cada lançamento', () => {
    expect(entryLabel(entry())).toBe('Compra por Pix')
    expect(entryLabel(entry({ method: 'crypto', partial: true }))).toBe('Compra por cripto (parcial)')
    expect(entryLabel(entry({ kind: 'presente', peer: { id: 'u', username: 'bia', display_name: '' } }))).toBe('Presente de bia')
    expect(entryLabel(entry({ kind: 'transferencia_enviada', peer: null }))).toBe('Presente para alguém que saiu da Salinha')
    expect(entryLabel(entry({ kind: 'gasto', description: 'Moldura' }))).toBe('Moldura')
    expect(entryLabel(entry({ kind: 'estorno' }))).toBe('Estorno')
    expect(entryLabel(entry({ kind: 'palpite_premio', description: 'Quem ganha?' }))).toBe('Palpite ganho: Quem ganha?')
    expect(entryLabel(entry({ kind: 'palpite_aposta' }))).toBe('Palpite')
    expect(peerName({ id: 'u', username: 'b', display_name: 'Bia' })).toBe('Bia')
  })
  it('data e visibilidade', () => {
    expect(entryDate('2026-12-06T15:04:00')).toBe('06/12/2026 15:04')
    expect(sectionVisible(null)).toBe(false)
    expect(sectionVisible({ enabled: false, balance_cents: 0, entries: [] })).toBe(false)
    expect(sectionVisible({ enabled: false, balance_cents: 100, entries: [] })).toBe(true)
  })
})
