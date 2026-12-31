import { beforeEach, expect, it, vi } from 'vitest'
import { cutSong } from '../lib/clip/cutSong'
import { createClipPage, type ClipReply } from './noteClipEmbed'

vi.mock('../lib/clip/cutSong', () => ({ cutSong: vi.fn() }))

const b64 = (text: string): string => btoa(text)
let replies: ClipReply[]
let page: ReturnType<typeof createClipPage>

beforeEach(() => {
  replies = []
  page = createClipPage((r) => replies.push(r))
})

it('junta os pedaços, diz o nome e devolve só o trecho', async () => {
  const tag = `ID3\x03\0\0\0\0\0\x18TIT2\0\0\0\x04\0\0\x03Uma\0\0\0\0\0\0\0\0\0\0\0`
  page.push(b64('lixo'), true)
  page.push(b64(tag.slice(0, 9)), true)
  page.push(b64(tag.slice(9)), false)
  page.open()
  expect(replies).toEqual([{ type: 'opened', title: 'Uma' }])

  const range = { startMs: 1_000, lengthMs: 2_000 }
  vi.mocked(cutSong).mockResolvedValue({ data: Uint8Array.of(1, 2, 255), type: 'audio/webm', durationMs: 2_000 })
  await page.cut(range, 9_000)
  expect(replies[1]).toEqual({ type: 'clip', base64: 'AQL/', mimeType: 'audio/webm', durationMs: 2_000 })
  const [sent, ...rest] = vi.mocked(cutSong).mock.calls[0]
  expect(sent.byteLength).toBe(tag.length)
  expect(rest).toEqual([range, 9_000])
})

it('áudio que não abre avisa o app', async () => {
  vi.mocked(cutSong).mockRejectedValue(new Error('decode'))
  await page.cut({ startMs: 0, lengthMs: 1_000 }, 1_000)
  expect(replies).toEqual([{ type: 'failed' }])
})
