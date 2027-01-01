import { readSoundDuration } from '../../expressions/lib/soundUpload'
import type { ClipBridge } from './clipBridge'
import { openSong, saveSong } from './songFile'

jest.mock('../../expressions/lib/soundUpload', () => ({ readSoundDuration: jest.fn() }))
jest.mock('expo-file-system', () => ({ File: jest.fn(() => ({ base64: async () => 'AAAA' })), Paths: { cache: '/cache' } }))

const duration = jest.mocked(readSoundDuration)
const bridge = (over: Partial<ClipBridge> = {}): ClipBridge => ({
  receive: jest.fn(),
  open: jest.fn(async () => 'Evidências'),
  cut: jest.fn(async () => ({ base64: 'AQL/', mimeType: 'audio/webm', durationMs: 30_000 })),
  dispose: jest.fn(),
  restart: jest.fn(),
  ...over
})
const picked = { uri: 'file:///a.mp3', name: 'a.mp3', mimeType: 'audio/mpeg', size: 1000 }

beforeEach(() => duration.mockResolvedValue(90_000))

describe('openSong', () => {
  it('entrega o arquivo à página e sugere o nome dos metadados', async () => {
    const page = bridge()
    expect(await openSong(picked, page)).toEqual({ song: { uri: 'file:///a.mp3', name: 'a.mp3', durationMs: 90_000 }, title: 'Evidências' })
    expect(page.open).toHaveBeenCalledWith('AAAA')
  })

  it('recusa antes de ler: tipo, tamanho e duração', async () => {
    const page = bridge()
    expect(await openSong({ ...picked, mimeType: 'image/png' }, page)).toEqual({ error: expect.stringContaining('áudio') })
    expect(await openSong({ uri: 'x', name: 'x', size: 26 * 1024 * 1024 }, page)).toEqual({ error: expect.stringContaining('25 MB') })
    duration.mockResolvedValue(11 * 60_000)
    expect(await openSong(picked, page)).toEqual({ error: 'Use uma música de até 10 minutos.' })
    duration.mockResolvedValue(0)
    expect(await openSong(picked, page)).toEqual({ error: expect.stringContaining('abrir') })
    expect(page.open).not.toHaveBeenCalled()
  })

  it('página que não responde vira erro', async () => {
    expect(await openSong(picked, bridge({ open: jest.fn().mockRejectedValue(new Error('demorou')) }))).toEqual({ error: expect.stringContaining('abrir') })
  })
})

describe('saveSong', () => {
  const draft = { song: { uri: 'x', name: 'x', durationMs: 90_000 }, range: { startMs: 0, lengthMs: 30_000 }, title: ' Uma ', text: ' oi ' }

  it('corta, avisa e salva', async () => {
    const target = { text: '', save: jest.fn(async () => {}), remove: jest.fn() }
    const sending = jest.fn()
    expect(await saveSong(draft, bridge(), target, sending)).toBeNull()
    expect(sending).toHaveBeenCalledTimes(1)
    expect(target.save).toHaveBeenCalledWith({ base64: 'AQL/', mimeType: 'audio/webm', durationMs: 30_000 }, 'Uma', 'oi')
  })

  it('erro no corte e recusa do servidor viram texto', async () => {
    const target = { text: '', save: jest.fn().mockRejectedValue({ status: 413 }), remove: jest.fn() }
    expect(await saveSong(draft, bridge(), target, jest.fn())).toContain('grande demais')
    const broken = bridge({ cut: jest.fn().mockRejectedValue(new Error('morreu')) })
    expect(await saveSong(draft, broken, target, jest.fn())).toContain('abrir')
  })
})
