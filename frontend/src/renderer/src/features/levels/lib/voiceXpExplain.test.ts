import { describe, expect, it } from 'vitest'
import { explainVoiceXp, voiceXpSummary, type VoiceXpInput } from './voiceXpExplain'

const me = {
  user_id: 'u1',
  level: 12,
  xp: 5000,
  xp_into_level: 1360,
  xp_for_next: 1420,
  voice_seconds: 4500
}
const input = (extra: Partial<VoiceXpInput> = {}): VoiceXpInput => ({
  me,
  pauseReason: null,
  group: null,
  event: null,
  christmas: 0,
  ...extra
})
const happyHour = { name: 'Happy Hour', percent: 200, remaining: '12:04' }

describe('explainVoiceXp: quanto falta', () => {
  it('sem bônus: 10 XP por minuto', () => {
    const view = explainVoiceXp(input())
    expect(view.status).toEqual({ paused: false, text: 'Ganhando 10 XP por minuto' })
    expect(view.remaining).toBe('Faltam 60 XP para o nível 13, cerca de 6 min de call.')
    expect(view.voiceTime).toBe('1 h 15 min de call no total')
  })

  it('o tempo que falta já conta o bônus de agora', () => {
    const view = explainVoiceXp(input({ group: { percent: 125, eligible: 3 } }))
    expect(view.status.text).toBe('Ganhando 12,5 XP por minuto')
    expect(view.remaining).toBe('Faltam 60 XP para o nível 13, cerca de 5 min de call.')
  })

  it('falta 1 XP, no singular; milhar com ponto', () => {
    const one = explainVoiceXp(input({ me: { ...me, xp_into_level: 1419 } }))
    expect(one.remaining).toBe('Falta 1 XP para o nível 13, cerca de 1 min de call.')
    const all = explainVoiceXp(input({ me: { ...me, xp_into_level: 0 } }))
    expect(all.remaining).toBe('Faltam 1.420 XP para o nível 13, cerca de 2 h 22 min de call.')
  })
})

describe('explainVoiceXp: pausado diz por quê e como voltar', () => {
  it.each([
    [
      'muted',
      'XP pausado: você está mutado ou ensurdecido',
      'Abra o microfone e volte a ouvir para ganhar de novo.'
    ],
    [
      'no_listeners',
      'XP pausado: falta alguém ouvindo',
      'É preciso outra pessoa na call, sem estar ensurdecida e com o e-mail confirmado.'
    ],
    ['afk', 'XP pausado: 10 minutos sem falar', 'É só falar para voltar a ganhar.'],
    [
      'calling',
      'XP pausado: a call ainda não começou',
      'Você começa a ganhar quando ela conectar.'
    ]
  ] as const)('%s', (pauseReason, text, hint) => {
    expect(explainVoiceXp(input({ pauseReason })).status).toEqual({ paused: true, text, hint })
  })
})

describe('explainVoiceXp: o que aumenta agora', () => {
  it('sem nada: diz com quantas pessoas começa', () => {
    const view = explainVoiceXp(input())
    expect(view.bonuses).toEqual([])
    expect(view.total).toBeNull()
    expect(view.nextBonus).toBe('Com 3 pessoas ganhando XP na call, você ganha 1,25x.')
  })

  it('bônus da call com o número de pessoas e a próxima faixa', () => {
    const view = explainVoiceXp(input({ group: { percent: 150, eligible: 5 } }))
    expect(view.bonuses).toEqual([{ label: '5 pessoas ganhando XP', value: '1,5x' }])
    expect(view.total).toBeNull()
    expect(view.nextBonus).toBe('Com 7 pessoas ganhando XP na call, sobe para 1,75x.')
  })

  it('sem saber quantas pessoas, mostra a faixa', () => {
    const view = explainVoiceXp(input({ group: { percent: 175, eligible: 0 } }))
    expect(view.bonuses[0].label).toBe('7 a 9 pessoas ganhando XP')
  })

  it('no bônus máximo não há próxima faixa', () => {
    expect(explainVoiceXp(input({ group: { percent: 400, eligible: 22 } })).nextBonus).toBeNull()
  })

  it('evento e badge de Natal entram na lista, com o total de tudo junto', () => {
    const view = explainVoiceXp(
      input({ group: { percent: 150, eligible: 6 }, event: happyHour, christmas: 100 })
    )
    expect(view.bonuses).toEqual([
      { label: '6 pessoas ganhando XP', value: '1,5x' },
      { label: 'Happy Hour, termina em 12:04', value: '2x' },
      { label: 'Seu badge de Natal', value: '+1x' }
    ])
    expect(view.total).toBe('4,5x')
    expect(view.status.text).toBe('Ganhando 45 XP por minuto')
  })
})

describe('explainVoiceXp: detalhes', () => {
  it('todas as faixas, com a de agora marcada', () => {
    const { groupTable } = explainVoiceXp(input({ group: { percent: 150, eligible: 5 } }))
    expect(groupTable).toHaveLength(7)
    expect(groupTable[0]).toEqual({ people: '3 ou 4 pessoas', value: '1,25x', current: false })
    expect(groupTable.filter((r) => r.current)).toEqual([
      { people: '5 ou 6 pessoas', value: '1,5x', current: true }
    ])
  })

  it('quanto custa este nível e o seguinte', () => {
    expect(explainVoiceXp(input()).levelCost).toBe(
      'Cada nível pede mais XP: do 12 para o 13 são 1.420, do 13 para o 14 são 1.595.'
    )
  })
})

describe('voiceXpSummary', () => {
  it('o essencial numa frase, com o motivo da pausa', () => {
    expect(voiceXpSummary(me, null)).toBe('Faltam 60 XP para o nível 13.')
    expect(voiceXpSummary(me, 'afk')).toBe(
      'XP pausado: 10 minutos sem falar. É só falar para voltar a ganhar. Faltam 60 XP para o nível 13.'
    )
  })
})
