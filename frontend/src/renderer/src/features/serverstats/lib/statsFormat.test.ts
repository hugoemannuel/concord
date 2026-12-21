import { describe, expect, it } from 'vitest'
import type { ServerStats } from '../api/serverStats'
import {
  changeLabel,
  countingNotes,
  dayLabel,
  hourBars,
  isEmptyStats,
  newcomersLine,
  newcomersMissing,
  peakLine,
  statTiles,
  voiceLabel
} from './statsFormat'

const day = { day: '2026-12-20', messages: 0, active: 0, joins: 0, leaves: null, voice_seconds: null }
const none = { value: 0, previous: null }

const stats = (over: Partial<ServerStats> = {}): ServerStats => ({
  days: 7,
  from: '2026-12-14',
  to: '2026-12-20',
  since: '2026-12-01',
  min_people: 5,
  members: none,
  joins: none,
  leaves: none,
  messages: none,
  active: none,
  voice_seconds: none,
  series: [],
  channels: [],
  hours: [],
  newcomers: null,
  ...over
})

const hint = (s: ServerStats, label: string): string | undefined => statTiles(s).find((t) => t.label === label)?.hint

describe('estatísticas em texto', () => {
  it('dia e tempo em voz', () => {
    expect(dayLabel('2026-01-05')).toBe('05/01')
    expect(voiceLabel(0)).toBe('0 min')
    expect(voiceLabel(2700)).toBe('45 min')
    expect(voiceLabel(5400)).toBe('1,5 h')
    expect(voiceLabel(462_600)).toBe('129 h')
  })

  it('mudança em relação ao período anterior', () => {
    expect(changeLabel({ value: 112, previous: 100 })).toBe(' (+12%)')
    expect(changeLabel({ value: 95, previous: 100 })).toBe(' (−5%)')
    expect(changeLabel({ value: 100, previous: 100 })).toBe(' (igual)')
    expect(changeLabel({ value: 8, previous: 0 })).toBe('')
    expect(changeLabel({ value: 8, previous: null })).toBe('')
  })

  it('os números comparam com o período anterior', () => {
    const s = stats({
      members: { value: 42, previous: 40 },
      messages: { value: 1500, previous: 1000 },
      voice_seconds: { value: 7200, previous: 3600 }
    })
    expect(statTiles(s)[0]).toEqual({ label: 'Membros', value: '42', hint: '40 há 7 dias (+5%)' })
    expect(statTiles(s)[3]).toEqual({
      label: 'Mensagens',
      value: '1.500',
      hint: '1.000 nos 7 dias anteriores (+50%)'
    })
    expect(hint(s, 'Tempo em voz')).toBe('1 h nos 7 dias anteriores (+100%)')
  })

  it('sem comparação, diz desde quando conta', () => {
    const s = stats({ since: '2026-12-18', series: [day] })
    expect(hint(s, 'Tempo em voz')).toBe('Conta desde 18/12')
    expect(hint(s, 'Saídas')).toBe('Conta desde 18/12')
    expect(hint(s, 'Pessoas ativas por dia')).toBe('Em média')
    expect(hint(s, 'Mensagens')).toBe('')
    expect(hint(stats(), 'Saídas')).toBe('')
  })

  it('vazio: nenhum dia ou só dias sem nada', () => {
    expect(isEmptyStats(stats())).toBe(true)
    expect(isEmptyStats(stats({ series: [day] }))).toBe(true)
    expect(isEmptyStats(stats({ series: [day, { ...day, voice_seconds: 60 }] }))).toBe(false)
  })

  it('horário de mais movimento', () => {
    expect(hourBars([null, 2])).toEqual([
      { label: '0h', value: null },
      { label: '1h', value: 2 }
    ])
    expect(peakLine([null, 2, 6.5, 3])).toBe('Mais movimento às 2h: 6,5 pessoas ativas, em média.')
    expect(peakLine([null, 1])).toBe('Mais movimento às 1h: 1 pessoa ativa, em média.')
    // Servidor pequeno: a média não chega a 1, mas a hora certa ainda aparece.
    expect(peakLine([null, 0.06, 0.14])).toBe('Mais movimento às 2h.')
    expect(peakLine([null, null])).toBeNull()
  })

  it('quem voltou depois de entrar', () => {
    expect(newcomersLine({ from: '2026-12-01', to: '2026-12-07', joined: 12, returned_pct: 70 })).toBe(
      'Das 12 entradas entre 01/12 e 07/12, cerca de 70% escreveram ou entraram em voz entre o 7º e o 13º dia no servidor.'
    )
    expect(newcomersLine({ from: '2026-12-07', to: '2026-12-07', joined: 5, returned_pct: 20 })).toBe(
      'Das 5 entradas em 07/12, cerca de 20% escreveram ou entraram em voz entre o 7º e o 13º dia no servidor.'
    )
    expect(newcomersMissing(stats())).toContain('só conta quem entrou depois de 01/12')
  })

  it('a nota de desde quando conta só aparece enquanto faz diferença', () => {
    expect(countingNotes(stats())).toHaveLength(2)
    // Servidor criado depois do começo da contagem: não há "antes disso".
    expect(countingNotes(stats({ since: '2026-12-18', series: [{ ...day, voice_seconds: 0 }] }))).toHaveLength(2)
    expect(countingNotes(stats({ since: '2026-12-18', series: [day] }))[2]).toContain('Voz e saídas contam desde 18/12.')
    const compared = stats({ messages: { value: 9, previous: 4 } })
    expect(countingNotes(compared)[2]).toBe(
      'Mensagens apagadas antes de 01/12 não entram na conta nem na comparação.'
    )
    expect(countingNotes({ ...compared, joins: { value: 1, previous: 1 } })).toHaveLength(2)
  })
})
