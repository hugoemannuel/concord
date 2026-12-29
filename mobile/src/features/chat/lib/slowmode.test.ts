import { formatWait, locksAfterSend, NO_SLOWMODE, remainingSeconds, slowmodeView } from './slowmode'

const rule = { seconds: 30, exempt: false }

describe('modo lento', () => {
  it('espera como relógio', () => {
    expect([12, 65, 3600].map(formatWait)).toEqual(['0:12', '1:05', '1:00:00'])
  })

  it('a faixa diz a regra, a espera ou que a pessoa é isenta', () => {
    expect(slowmodeView(rule, 0)).toEqual({ text: 'Modo lento: 1 mensagem a cada 30 s', blocked: false })
    expect(slowmodeView(rule, 12)).toEqual({ text: 'Modo lento: aguarde 0:12', blocked: true })
    expect(slowmodeView({ ...rule, exempt: true }, 12)).toEqual({ text: 'Modo lento ativado (você está isento)', blocked: false })
    expect(slowmodeView(NO_SLOWMODE, 12)).toEqual({ text: null, blocked: false })
  })

  it('conta os segundos para cima e nunca negativo', () => {
    expect(remainingSeconds(10_500, 9_000)).toBe(2)
    expect(remainingSeconds(1_000, 9_000)).toBe(0)
  })

  it('a vez conta em mensagem e em /tts, não em comando nem para isento', () => {
    expect(locksAfterSend(rule, 'oi')).toBe(true)
    expect(locksAfterSend(rule, '')).toBe(true)
    expect(locksAfterSend(rule, '/tts oi')).toBe(true)
    expect(locksAfterSend(rule, ' /play x')).toBe(false)
    expect(locksAfterSend({ ...rule, exempt: true }, 'oi')).toBe(false)
    expect(locksAfterSend(NO_SLOWMODE, 'oi')).toBe(false)
  })
})
