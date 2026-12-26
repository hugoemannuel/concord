import { describe, expect, it } from 'vitest'
import {
  attempted,
  DECODE_RECOVERY,
  decodeRecoveryTick,
  initialDecodeRecovery,
  newSubscription,
  recoveryStep,
  type DecodeFailure,
  type DecodeRecoveryState
} from './screenDecodeRecovery'
import type { ReceiveRates } from './screenReceiveRates'

const reading = (over: Partial<ReceiveRates> = {}): ReceiveRates => ({
  codec: 'h265',
  decoder: 'ExternalDecoder (D3D11VideoDecoder)',
  receivedFps: 60,
  decodedFps: 60,
  decodeMs: 3,
  lossRatio: 0,
  ...over
})
const good = reading()
const stalled = reading({ decodedFps: 0, decodeMs: null })
const dead = reading({
  decoder: 'NullVideoDecoder (fallback from: ExternalDecoder (D3D11VideoDecoder))',
  decodedFps: 0,
  decodeMs: null
})

/** O processo de vídeo do Windows caiu: esta janela não cria mais decodificador da placa. */
const none = reading({ decoder: 'NullVideoDecoder', decodedFps: 0, decodeMs: null })

/** Passa as leituras e devolve em qual (a partir de 1) cada falha apareceu. `act`: o app fez algo com ela. */
function run(
  readings: (ReceiveRates | null)[],
  start: DecodeRecoveryState = initialDecodeRecovery(),
  act = true
): { state: DecodeRecoveryState; failures: (DecodeFailure & { at: number })[] } {
  let state = start
  const failures: (DecodeFailure & { at: number })[] = []
  readings.forEach((rates, i) => {
    const out = decodeRecoveryTick(state, rates)
    state = out.failure && act ? attempted(out.state) : out.state
    if (out.failure) failures.push({ ...out.failure, at: i + 1 })
  })
  return { state, failures }
}
const times = (n: number, rates: ReceiveRates | null): (ReceiveRates | null)[] => Array(n).fill(rates)

describe('decodeRecoveryTick', () => {
  it('regressão: o decodificador morreu (NullVideoDecoder) com a live chegando → age na primeira leitura', () => {
    const { failures } = run([...times(5, good), dead])
    expect(failures).toEqual([
      expect.objectContaining({ at: 6, attempt: 1, lost: 'caiu', opened: true, cardFails: false })
    ])
  })

  it('morto já na primeira leitura da assinatura: não espera o quadro-chave', () => {
    expect(run([null, dead]).failures).toHaveLength(1)
  })

  it('morto e nada chegando (live parada ou pausada): não faz nada', () => {
    expect(run(times(20, { ...dead, receivedFps: 0 })).failures).toEqual([])
  })

  it('travado no meio da live: só depois de leituras seguidas', () => {
    const { failures } = run([...times(5, good), ...times(DECODE_RECOVERY.readings, stalled)])
    expect(failures.map((f) => f.at)).toEqual([5 + DECODE_RECOVERY.readings])
    expect(failures[0]).toMatchObject({ attempt: 1, lost: null, opened: true, cardFails: false })
  })

  it('o começo da live não conta (esperando o quadro-chave)', () => {
    const limit = DECODE_RECOVERY.warmup + DECODE_RECOVERY.readings
    expect(run(times(limit - 1, stalled)).failures).toEqual([])
    expect(run(times(limit, stalled)).failures).toHaveLength(1)
  })

  it('leitura boa, sem medida, perda de pacotes ou poucos quadros zeram a contagem', () => {
    const almost = times(DECODE_RECOVERY.readings - 1, stalled)
    for (const between of [
      good,
      null,
      { ...stalled, lossRatio: 0.05 },
      { ...stalled, receivedFps: 2 }
    ])
      expect(run([...times(5, good), ...almost, between, ...almost]).failures).toEqual([])
  })

  it('só o H.265: o H.264 tem o decodificador do processador embaixo', () => {
    expect(run(times(30, { ...stalled, codec: 'h264' })).failures).toEqual([])
  })

  it('regressão: decodificador só lento (jogo ocupando a placa) não é falha: é do screenDecodeOverload', () => {
    for (const slow of [
      reading({ receivedFps: 13, decodedFps: 8 }),
      reading({ receivedFps: 60, decodedFps: 10, decodeMs: 95 }),
      reading({ receivedFps: 60, decodedFps: 2 })
    ])
      expect(run(times(30, slow)).failures).toEqual([])
  })

  it('regressão (GTX 970): um quadro perdido a cada dois segundos é nada, e nem conta como ter aberto', () => {
    const { failures } = run(times(60, reading({ receivedFps: 12.9, decodedFps: 0.4 })))
    expect(failures.slice(0, 2).map((f) => [f.opened, f.cardFails])).toEqual([
      [false, false],
      [false, true]
    ])
  })

  it('o decodificador novo da placa também não abre: a culpa é da placa', () => {
    const { failures } = run([dead, null, dead])
    expect(failures.map((f) => [f.attempt, f.cardFails])).toEqual([
      [1, false],
      [2, true]
    ])
  })

  it('o processo de vídeo caiu e não há decodificador para criar: a placa não tem culpa', () => {
    expect(run([null, none]).failures[0]).toMatchObject({ lost: 'sem', cardFails: false })
    expect(run([dead, null, none]).failures.at(-1)).toMatchObject({
      attempt: 2,
      lost: 'sem',
      cardFails: false
    })
  })

  it('voltou e caiu de novo pouco depois: segunda tentativa, mas o novo abria', () => {
    const { failures } = run([dead, null, ...times(10, good), dead])
    expect(failures.at(-1)).toMatchObject({ attempt: 2, opened: true, cardFails: false })
  })

  it('imagem em H.264 no meio não diz que a placa abre o H.265', () => {
    const { failures } = run([dead, ...times(10, reading({ codec: 'h264' })), dead])
    expect(failures.at(-1)).toMatchObject({ attempt: 2, opened: false, cardFails: true })
  })

  it('regressão: enquanto o app não faz nada a falha continua de pé, na mesma tentativa', () => {
    const { failures } = run([dead, dead, ...times(20, dead)], initialDecodeRecovery(), false)
    expect(failures).toHaveLength(22)
    expect(new Set(failures.map((f) => f.attempt))).toEqual(new Set([1]))
    // Travado também: depois da espera, a cada leitura.
    const slow = run([...times(5, good), ...times(DECODE_RECOVERY.readings + 4, stalled)], undefined, false)
    expect(slow.failures.map((f) => f.at)).toEqual([8, 9, 10, 11, 12])
  })

  it('minutos seguidos de imagem boa devolvem as tentativas', () => {
    const { failures } = run([dead, null, ...times(DECODE_RECOVERY.forgetAfter, good), dead])
    expect(failures.map((f) => f.attempt)).toEqual([1, 1])
  })

  it('assinatura nova (a pessoa parou e voltou a assistir) recomeça a espera e guarda as tentativas', () => {
    const { state } = run([dead, null, ...times(5, good), stalled])
    const again = newSubscription(state)
    const limit = DECODE_RECOVERY.warmup + DECODE_RECOVERY.readings
    expect(run(times(limit - 1, stalled), again).failures).toEqual([])
    expect(run(times(limit, stalled), again).failures[0]).toMatchObject({ attempt: 2 })
  })
})

describe('recoveryStep', () => {
  const failure = (over: Partial<DecodeFailure> = {}): DecodeFailure => ({
    attempt: 1,
    lost: 'caiu',
    opened: false,
    cardFails: false,
    rates: dead,
    ...over
  })

  it('a primeira vez é uma assinatura nova, que cria outro decodificador', () => {
    expect(recoveryStep(failure(), 'livre')).toBe('reassinar')
    expect(recoveryStep(failure({ lost: null }), 'bloqueada')).toBe('reassinar')
  })

  it('regressão: sem decodificador para criar, ou o novo também parou: a reserva em H.264', () => {
    expect(recoveryStep(failure({ lost: 'sem' }), 'livre')).toBe('reserva')
    expect(recoveryStep(failure({ attempt: 2 }), 'livre')).toBe('reserva')
    // Mesmo com as assinaturas gastas: a reserva é outro caminho.
    expect(recoveryStep(failure({ attempt: 9 }), 'livre')).toBe('reserva')
  })

  it('regressão: a reserva é o passo certo e está bloqueada: espera, em vez de gastar as tentativas', () => {
    expect(recoveryStep(failure({ lost: 'sem' }), 'bloqueada')).toBe('esperar')
    expect(recoveryStep(failure({ attempt: 2 }), 'bloqueada')).toBe('esperar')
  })

  it('bloqueada, mas a última assinatura trouxe imagem: outra pode trazer de novo, com limite', () => {
    const opened = { opened: true }
    expect(recoveryStep(failure({ ...opened, attempt: 2 }), 'bloqueada')).toBe('reassinar')
    expect(recoveryStep(failure({ ...opened, attempt: 3 }), 'bloqueada')).toBe('reassinar')
    expect(recoveryStep(failure({ ...opened, attempt: 4 }), 'bloqueada')).toBe('esperar')
    expect(recoveryStep(failure({ ...opened, attempt: 2, lost: 'sem' }), 'bloqueada')).toBe('esperar')
  })

  it('já sem o H.265 e ele continua vindo: assina de novo, com limite', () => {
    const steps = [1, 2, 3, 4, 5].map((attempt) => recoveryStep(failure({ attempt }), 'usada'))
    expect(steps).toEqual(['reassinar', 'reassinar', 'reassinar', 'esperar', 'esperar'])
  })
})
