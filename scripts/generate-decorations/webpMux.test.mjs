import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractFrameChunks, muxAnimatedWebP } from './webpMux.mjs'

function fakeWebP(chunks) {
  const parts = [Buffer.from('WEBP', 'ascii')]
  for (const [fourcc, data] of chunks) {
    const pad = data.length % 2 === 1 ? 1 : 0
    const h = Buffer.alloc(8 + data.length + pad)
    h.write(fourcc, 0, 4, 'ascii')
    h.writeUInt32LE(data.length, 4)
    data.copy(h, 8)
    parts.push(h)
  }
  const body = Buffer.concat(parts)
  const out = Buffer.alloc(8 + body.length)
  out.write('RIFF', 0, 4, 'ascii')
  out.writeUInt32LE(body.length, 4)
  body.copy(out, 8)
  return out
}

function parseChunks(buf) {
  assert.equal(buf.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buf.readUInt32LE(4), buf.length - 8)
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP')
  const list = []
  let offset = 12
  while (offset < buf.length) {
    const fourcc = buf.toString('ascii', offset, offset + 4)
    const size = buf.readUInt32LE(offset + 4)
    list.push({ fourcc, payload: buf.subarray(offset + 8, offset + 8 + size) })
    offset += 8 + size + (size % 2)
  }
  return list
}

test('extractFrameChunks mantém ALPH e VP8 com padding par', () => {
  const src = fakeWebP([
    ['VP8X', Buffer.alloc(10)],
    ['ALPH', Buffer.from([1, 2, 3])],
    ['VP8 ', Buffer.from([10, 20, 30, 40])]
  ])
  const extracted = extractFrameChunks(src)
  assert.equal(extracted.toString('ascii', 0, 4), 'ALPH')
  assert.equal(extracted.readUInt32LE(4), 3)
  assert.equal(extracted.toString('ascii', 12, 16), 'VP8 ')
})

test('muxAnimatedWebP monta RIFF válido com VP8X, ANIM e N ANMF', () => {
  const frame1 = fakeWebP([
    ['ALPH', Buffer.from([1, 2, 3, 4])],
    ['VP8 ', Buffer.from([5, 6, 7, 8])]
  ])
  const frame2 = fakeWebP([['VP8L', Buffer.from([9, 10, 11, 12, 13])]])

  const animated = muxAnimatedWebP([frame1, frame2], { width: 240, height: 240, durationMs: 80 })
  const chunks = parseChunks(animated)

  assert.deepEqual(
    chunks.map((c) => c.fourcc),
    ['VP8X', 'ANIM', 'ANMF', 'ANMF']
  )
  // VP8X flags: animation (0x02) + alpha (0x10)
  assert.equal(chunks[0].payload[0], 0x12)
  // Dimensões 240x240 -> 239 (0xEF) em 24-bit LE
  assert.equal(chunks[0].payload[4], 239)
  assert.equal(chunks[0].payload[7], 239)
  // ANIM: loop infinito = 0
  assert.equal(chunks[1].payload.readUInt16LE(4), 0)
  // ANMF duração 80ms e flags 0x03
  assert.equal(chunks[2].payload[12], 80)
  assert.equal(chunks[2].payload[15], 0x03)
  assert.equal(chunks[3].payload.toString('ascii', 16, 20), 'VP8L')
})
