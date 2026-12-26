import { describe, expect, it } from 'vitest'
import {
  DECODE_RECOVERY,
  decodeRecoveryTick,
  initialDecodeRecovery,
  newSubscription,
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

/** Passa as leituras e devolve em qual (a partir de 1) cada falha apareceu. */
function run(
  readings: (ReceiveRates | null)[],
  start: DecodeRecoveryState = initialDecodeRecovery()
): { state: DecodeRecoveryState; failures: (DecodeFailure & { at: number })[] } {
  let state = start
  const failures: (DecodeFailure & { at: number })[] = []
  readings.forEach((rates, i) => {
    const out = decodeRecoveryTick(state, rates)
    state = out.state
    if (out.failure) failures.push({ ...out.failure, at: i + 1 })
  })
  return { state, failures }
}
const times = (n: number, rates: ReceiveRates | null): (ReceiveRates | null)[] => Array(n).fill(rates)

describe('decodeRecoveryTick', () => {
  it('regressão: o decodificador morreu (NullVideoDecoder) com a live chegando → age na primeira leitura', () => {
    const { failures } = run([...times(5, good), dead])
    expect(failures).toEqual([
      expect.objectContaining({ at: 6, attempt: 1, renewable: true, cardFails: false })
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
    expect(failures[0]).toMatchObject({ attempt: 1, renewable: true, cardFails: false })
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

  it('decodificador só lento não é falha (é do screenDecodeOverload)', () => {
    expect(run(times(30, reading({ receivedFps: 13, decodedFps: 8 }))).failures).toEqual([])
  })

  it('o decodificador novo da placa também não abre: reassinar não adianta, e a culpa é da placa', () => {
    const { failures } = run([dead, null, dead])
    expect(failures.map((f) => [f.attempt, f.renewable, f.cardFails])).toEqual([
      [1, true, false],
      [2, false, true]
    ])
  })

  it('regressão: o processo de vídeo caiu e não há decodificador para criar: nem reassina, e a placa não tem culpa', () => {
    expect(run([null, none]).failures[0]).toMatchObject({ renewable: false, cardFails: false })
    expect(run([dead, null, none]).failures.at(-1)).toMatchObject({
      attempt: 2,
      renewable: false,
      cardFails: false
    })
  })

  it('voltou e caiu de novo pouco depois: segunda tentativa, mas o novo abria', () => {
    const { failures } = run([dead, null, ...times(10, good), dead])
    expect(failures.at(-1)).toMatchObject({ attempt: 2, renewable: false, cardFails: false })
  })

  it('tem limite: não fica em laço', () => {
    const { failures } = run(times(500, dead))
    expect(failures).toHaveLength(DECODE_RECOVERY.maxAttempts)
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
