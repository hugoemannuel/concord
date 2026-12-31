import { beforeEach, describe, expect, it } from 'vitest'
import {
  EngineRun,
  noteEngineSkipped,
  noteRefusedEncoders,
  takeEngineEvents,
  whySkipped
} from './liveEngineLog'

const AVAILABLE = { available: true, auto: true, picker: true, encoders: [] }
const details = (): string[] => takeEngineEvents().map((e) => `${e.type}: ${e.detail}`)

beforeEach(() => void takeEngineEvents())

describe('EngineRun', () => {
  it('caiu no ar: quando, por quê, há quanto tempo e o erro do driver', () => {
    let now = 0
    const run = new EngineRun(false, () => now)
    now = 2_000
    run.wentLive()
    now = 42_400
    run.error('encoder_failed', 'o driver de vídeo travou')
    run.fell('encoder_failed')
    expect(details()).toEqual([
      'motor_caiu: no ar · encoder_failed · 40 s · o driver de vídeo travou'
    ])
  })

  it('não chegou ao ar: ao iniciar, ou ao recomeçar depois de a sala cair', () => {
    new EngineRun(false, () => 0).fell('publish_failed')
    new EngineRun(true, () => 0).fell('publish_failed')
    new EngineRun(false, () => 0).fell(new TypeError('Failed to fetch https://x/?token=jwt'))
    new EngineRun(false, () => 0).fell(null)
    expect(details()).toEqual([
      'motor_caiu: ao iniciar · publish_failed · 0 s',
      'motor_caiu: ao recomeçar · publish_failed · 0 s',
      'motor_caiu: ao iniciar · token · 0 s',
      'motor_caiu: ao iniciar · recusou · 0 s'
    ])
  })

  // Privacidade: o erro da conexão pode ter o endereço com o token, e o do processo, a pasta da pessoa.
  it('só leva a mensagem do codificador e da captura, curta', () => {
    const run = new EngineRun(false, () => 0)
    run.error('connect_failed', 'wss://servidor/?access_token=segredo')
    run.error('helper_failed', 'C:\\Users\\fulano\\native-live.log')
    run.fell('connect_failed')
    run.error('capture_failed', 'x'.repeat(500))
    run.fell('capture_failed')
    const [connect, capture] = details()
    expect(connect).toBe('motor_caiu: ao iniciar · connect_failed · 0 s')
    expect(capture.length).toBeLessThan(120)
  })

  // Regressão: 15 lives caíram com helper_exit e nenhuma dizia o código de saída do processo.
  it('o processo morreu: leva só o código de saída', () => {
    const run = new EngineRun(false, () => 0)
    run.error('helper_failed', 'saiu com código 3221225477')
    run.fell('helper_exit')
    expect(details()).toEqual([
      'motor_caiu: ao iniciar · helper_exit · 0 s · saiu com código 3221225477'
    ])
  })

  it('a sala caiu e a live recomeçou sozinha', () => {
    let now = 0
    const run = new EngineRun(false, () => now)
    run.wentLive()
    now = 90_000
    run.restarted('disconnected')
    expect(details()).toEqual(['motor_recomecou: no ar · disconnected · 90 s'])
  })
})

describe('takeEngineEvents', () => {
  it('leva e limpa; a voz só leva o que sobrou de uma live que nunca saiu', () => {
    noteEngineSkipped('vp8', 1_000)
    noteEngineSkipped('desligado', 50_000)
    expect(takeEngineEvents(60_000, 62_000).map((e) => e.detail)).toEqual(['vp8'])
    expect(takeEngineEvents(0, 62_000).map((e) => e.detail)).toEqual(['desligado'])
    expect(takeEngineEvents()).toEqual([])
  })

  it('o relógio do computador voltou: o evento vai do mesmo jeito', () => {
    noteEngineSkipped('vp8', 90_000)
    expect(takeEngineEvents(0, 1_000)).toHaveLength(1)
  })

  it('codificadores recusados: um evento cada, e os mais novos ficam se passar do teto', () => {
    noteRefusedEncoders(['NVENC AV1 3840x2160@60 · x', 'NVENC H.265 3840x2160@60 · y'])
    expect(takeEngineEvents().map((e) => e.type)).toEqual(['encoder_recusado', 'encoder_recusado'])
    for (let i = 0; i < 20; i++) noteEngineSkipped(`m${i}`)
    const kept = details()
    expect(kept).toHaveLength(8)
    expect(kept.at(-1)).toBe('motor_nao_usado: m19')
  })
})

describe('whySkipped', () => {
  it('o motivo de a live nem tentar o motor novo', () => {
    const base = { failed: false, availability: AVAILABLE }
    expect(whySkipped({ ...base, failed: true })).toBe('falhou antes')
    expect(whySkipped(base)).toBeNull()
    expect(whySkipped({ ...base, availability: null })).toBe('consulta demorou')
    const old = { ...AVAILABLE, available: false, why: 'windows antigo' as const }
    expect(whySkipped({ ...base, availability: old })).toBe('windows antigo')
  })
  it('Linux e máquina sem o motor: nada a dizer', () => {
    const off = { ...AVAILABLE, available: false }
    expect(whySkipped({ failed: false, availability: off })).toBeNull()
  })
})
