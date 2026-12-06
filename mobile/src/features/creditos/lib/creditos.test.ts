import { entryDate, entryLabel, formatBRL, peerName, sectionVisible, signedBRL } from './creditos'

const entry = (over = {}) => ({ id: 1, kind: 'recarga' as const, amount_cents: 1000, method: 'pix', description: '', created_at: '2026-12-06T15:04:00', ...over })

describe('creditos', () => {
  it('formata reais sem Intl', () => {
    expect(formatBRL(123456)).toBe('R$ 1.234,56')
    expect(formatBRL(-400)).toBe('-R$ 4,00')
    expect(formatBRL(5)).toBe('R$ 0,05')
    expect(signedBRL(1000)).toBe('+R$ 10,00')
    expect(signedBRL(-1000)).toBe('-R$ 10,00')
  })
  it('descrição de cada lançamento', () => {
    expect(entryLabel(entry())).toBe('Recarga por Pix')
    expect(entryLabel(entry({ method: 'crypto', partial: true }))).toBe('Recarga por cripto (parcial)')
    expect(entryLabel(entry({ kind: 'presente', peer: { id: 'u', username: 'bia', display_name: '' } }))).toBe('Presente de bia')
    expect(entryLabel(entry({ kind: 'transferencia_enviada', peer: null }))).toBe('Presente para alguém que saiu da Salinha')
    expect(entryLabel(entry({ kind: 'gasto', description: 'Moldura' }))).toBe('Moldura')
    expect(entryLabel(entry({ kind: 'estorno' }))).toBe('Estorno')
    expect(peerName({ id: 'u', username: 'b', display_name: 'Bia' })).toBe('Bia')
  })
  it('data e visibilidade', () => {
    expect(entryDate('2026-12-06T15:04:00')).toBe('06/12/2026 15:04')
    expect(sectionVisible(null)).toBe(false)
    expect(sectionVisible({ enabled: false, balance_cents: 0, entries: [] })).toBe(false)
    expect(sectionVisible({ enabled: false, balance_cents: 100, entries: [] })).toBe(true)
  })
})
