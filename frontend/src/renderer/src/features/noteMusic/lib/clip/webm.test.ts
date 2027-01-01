import { expect, it } from 'vitest'
import { muxWebm, opusHead } from './webm'

/** Os elementos EBML em ordem: id em hexa e onde o conteúdo começa e acaba. */
function elements(bytes: Uint8Array, from = 0, to = bytes.length): { id: string; body: Uint8Array }[] {
  const out: { id: string; body: Uint8Array }[] = []
  let at = from
  while (at < to) {
    const idSize = Math.clz32(bytes[at]) - 23
    const id = [...bytes.subarray(at, at + idSize)].map((b) => b.toString(16).padStart(2, '0')).join('')
    at += idSize
    const size = ((bytes[at] & 0x0f) << 24) | (bytes[at + 1] << 16) | (bytes[at + 2] << 8) | bytes[at + 3]
    out.push({ id, body: bytes.subarray(at + 4, at + 4 + size) })
    at += 4 + size
  }
  return out
}

it('grava um WebM só de áudio, com os pacotes no tempo certo', () => {
  const packets = [
    { data: Uint8Array.of(1, 2, 3), timestampMs: 0 },
    { data: Uint8Array.of(4), timestampMs: 29_980 }
  ]
  const file = muxWebm({ packets, channels: 2, sampleRate: 48_000, durationMs: 30_000 })
  // O servidor reconhece pelo começo (media.Sniff olha 64 bytes).
  expect(String.fromCharCode(...file.subarray(0, 64))).toContain('webm')

  const [header, segment] = elements(file)
  expect([header.id, segment.id]).toEqual(['1a45dfa3', '18538067'])
  const [info, tracks, cluster] = elements(segment.body)
  const duration = elements(info.body).find((e) => e.id === '4489')!.body
  expect(new DataView(duration.buffer, duration.byteOffset).getFloat64(0)).toBe(30_000)

  const track = elements(elements(tracks.body)[0].body)
  expect(String.fromCharCode(...track.find((e) => e.id === '86')!.body)).toBe('A_OPUS')
  expect(track.find((e) => e.id === '63a2')!.body).toEqual(opusHead(2, 48_000))

  const [, first, last] = elements(cluster.body)
  expect([...first.body]).toEqual([0x81, 0, 0, 0x80, 1, 2, 3])
  expect([...last.body]).toEqual([0x81, 29_980 >> 8, 29_980 & 255, 0x80, 4])
})
