import { muxWebm, type OpusPacket } from './webm'

// Compressão em Opus pelo WebCodecs: roda na hora, sem esperar os 30 s que o
// MediaRecorder levaria.

const BITRATE = { mono: 64_000, stereo: 96_000 } as const

const configFor = (channels: number, sampleRate: number): AudioEncoderConfig => ({
  codec: 'opus',
  numberOfChannels: channels,
  sampleRate,
  bitrate: channels > 1 ? BITRATE.stereo : BITRATE.mono
})

/** Este aparelho comprime em Opus? */
export async function canEncodeOpus(channels: number, sampleRate: number): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined') return false
  try {
    return (await AudioEncoder.isConfigSupported(configFor(channels, sampleRate))).supported === true
  } catch {
    return false
  }
}

/** Uma cópia dos bytes que o codificador entregou (o original é reaproveitado por ele). */
function bytesOf(source: AllowSharedBufferSource): Uint8Array {
  return ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength).slice()
    : new Uint8Array(source).slice()
}

/** Um segundo de som por vez, com os canais um depois do outro (f32-planar). */
function* audioBlocks(channels: Float32Array[], sampleRate: number): Generator<AudioData> {
  const total = channels[0].length
  for (let at = 0; at < total; at += sampleRate) {
    const frames = Math.min(sampleRate, total - at)
    const data = new Float32Array(frames * channels.length)
    channels.forEach((c, i) => data.set(c.subarray(at, at + frames), i * frames))
    yield new AudioData({
      format: 'f32-planar',
      sampleRate,
      numberOfFrames: frames,
      numberOfChannels: channels.length,
      timestamp: Math.round((at / sampleRate) * 1e6),
      data
    })
  }
}

export async function encodeOpus(channels: Float32Array[], sampleRate: number): Promise<Uint8Array> {
  const packets: OpusPacket[] = []
  let head: Uint8Array | undefined
  let failure: Error | null = null
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength)
      chunk.copyTo(data)
      packets.push({ data, timestampMs: chunk.timestamp / 1000 })
      const description = meta?.decoderConfig?.description
      if (description) head = bytesOf(description)
    },
    error: (err) => {
      failure = err
    }
  })
  encoder.configure(configFor(channels.length, sampleRate))
  for (const block of audioBlocks(channels, sampleRate)) {
    encoder.encode(block)
    block.close()
  }
  await encoder.flush()
  encoder.close()
  if (failure) throw failure
  const durationMs = (channels[0].length / sampleRate) * 1000
  return muxWebm({ packets, channels: channels.length, sampleRate, durationMs, head })
}
