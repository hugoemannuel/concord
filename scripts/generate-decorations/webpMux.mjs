/**
 * Muxer puro em Node.js para montar Animated WebP (RIFF/VP8X/ANIM/ANMF)
 * a partir de quadros WebP individuais com transparência (ALPH+VP8 ou VP8L).
 */

function writeUInt24LE(buf, value, offset) {
  buf[offset] = value & 0xff
  buf[offset + 1] = (value >> 8) & 0xff
  buf[offset + 2] = (value >> 16) & 0xff
}

function makeChunk(fourcc, payload) {
  const pad = payload.length % 2 === 1 ? 1 : 0
  const out = Buffer.alloc(8 + payload.length + pad)
  out.write(fourcc, 0, 4, 'ascii')
  out.writeUInt32LE(payload.length, 4)
  payload.copy(out, 8)
  return out
}

/**
 * Extrai os sub-chunks de imagem (`ALPH`, `VP8 `, `VP8L`) de um WebP estático.
 */
export function extractFrameChunks(webpBuf) {
  if (
    webpBuf.length < 12 ||
    webpBuf.toString('ascii', 0, 4) !== 'RIFF' ||
    webpBuf.toString('ascii', 8, 12) !== 'WEBP'
  ) {
    throw new Error('Buffer não é um WebP válido')
  }
  const chunks = []
  let offset = 12
  while (offset + 8 <= webpBuf.length) {
    const fourcc = webpBuf.toString('ascii', offset, offset + 4)
    const size = webpBuf.readUInt32LE(offset + 4)
    const end = offset + 8 + size
    if (end > webpBuf.length) {
      throw new Error(`Chunk ${fourcc} truncado`)
    }
    if (fourcc === 'ALPH' || fourcc === 'VP8 ' || fourcc === 'VP8L') {
      chunks.push(makeChunk(fourcc, webpBuf.subarray(offset + 8, end)))
    }
    offset = end + (size % 2)
  }
  if (!chunks.some((c) => c.toString('ascii', 0, 4) === 'VP8 ' || c.toString('ascii', 0, 4) === 'VP8L')) {
    throw new Error('WebP sem chunk VP8/VP8L')
  }
  return Buffer.concat(chunks)
}

/**
 * Constrói um Animated WebP (loop infinito) a partir de buffers WebP estáticos.
 * @param {Buffer[]} frames
 * @param {{ width: number, height: number, durationMs?: number, loopCount?: number }} opts
 */
export function muxAnimatedWebP(frames, { width, height, durationMs = 75, loopCount = 0 }) {
  if (!frames.length) throw new Error('Nenhum quadro informado')
  if (width < 1 || height < 1) throw new Error('Dimensões inválidas')

  const vp8xPayload = Buffer.alloc(10)
  // Bit 1 (0x02) = Animation, Bit 4 (0x10) = Alpha
  vp8xPayload[0] = 0x12
  writeUInt24LE(vp8xPayload, width - 1, 4)
  writeUInt24LE(vp8xPayload, height - 1, 7)

  const animPayload = Buffer.alloc(6)
  animPayload.writeUInt32LE(0, 0) // fundo transparente
  animPayload.writeUInt16LE(loopCount, 4) // 0 = loop infinito

  const anmfChunks = frames.map((frameBuf) => {
    const bitstream = extractFrameChunks(frameBuf)
    const header = Buffer.alloc(16)
    writeUInt24LE(header, 0, 0) // X / 2
    writeUInt24LE(header, 0, 3) // Y / 2
    writeUInt24LE(header, width - 1, 6)
    writeUInt24LE(header, height - 1, 9)
    writeUInt24LE(header, durationMs, 12)
    // Bit 0 = dispose to background (1), Bit 1 = do not blend (1) => 0x03
    header[15] = 0x03
    return makeChunk('ANMF', Buffer.concat([header, bitstream]))
  })

  const body = Buffer.concat([
    Buffer.from('WEBP', 'ascii'),
    makeChunk('VP8X', vp8xPayload),
    makeChunk('ANIM', animPayload),
    ...anmfChunks
  ])

  const riffHeader = Buffer.alloc(8)
  riffHeader.write('RIFF', 0, 4, 'ascii')
  riffHeader.writeUInt32LE(body.length, 4)
  return Buffer.concat([riffHeader, body])
}
