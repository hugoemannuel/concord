// Um WebM só com Opus, escrito à mão: o WebCodecs comprime, mas não grava o
// arquivo. Um Cluster só basta (o tempo do bloco cabe em 16 bits até 32 s).

export interface OpusPacket {
  data: Uint8Array
  timestampMs: number
}

export interface OpusTrack {
  packets: OpusPacket[]
  channels: number
  sampleRate: number
  durationMs: number
  /** O OpusHead que o codificador entregou (ausente = o padrão). */
  head?: Uint8Array
}

type Part = Uint8Array | number[]

function concat(parts: Part[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let at = 0
  for (const part of parts) {
    out.set(part, at)
    at += part.length
  }
  return out
}

/** Inteiro sem sinal, big-endian, em `size` bytes. */
function uint(value: number, size: number): number[] {
  const out: number[] = []
  for (let i = size - 1; i >= 0; i--) out.push(Math.floor(value / 256 ** i) % 256)
  return out
}

const ascii = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0))

function float64(value: number): Uint8Array {
  const out = new Uint8Array(8)
  new DataView(out.buffer).setFloat64(0, value)
  return out
}

/** Um elemento EBML: o id, o tamanho (sempre em 4 bytes) e o conteúdo. */
function element(id: number[], ...content: Part[]): Uint8Array {
  const body = concat(content)
  return concat([id, uint(body.length + 0x10000000, 4), body])
}

const PRE_SKIP = 312 // 6,5 ms a 48 kHz: o que o Opus gasta para começar

/** O cabeçalho do Opus (RFC 7845): canais, início a descartar e taxa original. */
export function opusHead(channels: number, sampleRate: number): Uint8Array {
  const out = new Uint8Array(19)
  out.set(ascii('OpusHead'))
  const view = new DataView(out.buffer)
  view.setUint8(8, 1)
  view.setUint8(9, channels)
  view.setUint16(10, PRE_SKIP, true)
  view.setUint32(12, sampleRate, true)
  return out
}

function trackEntry(track: OpusTrack): Uint8Array {
  const head = track.head ?? opusHead(track.channels, track.sampleRate)
  const preSkip = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(10, true)
  return element(
    [0xae],
    element([0xd7], [1]), // TrackNumber
    element([0x73, 0xc5], [1]), // TrackUID
    element([0x83], [2]), // TrackType: áudio
    element([0x86], ascii('A_OPUS')),
    element([0x56, 0xaa], uint(Math.round((preSkip / 48_000) * 1e9), 4)), // CodecDelay
    element([0x56, 0xbb], uint(80_000_000, 4)), // SeekPreRoll
    element([0x63, 0xa2], head), // CodecPrivate
    element([0xe1], element([0xb5], float64(48_000)), element([0x9f], [track.channels]))
  )
}

const block = ({ data, timestampMs }: OpusPacket): Uint8Array =>
  element([0xa3], [0x81], uint(Math.round(timestampMs), 2), [0x80], data)

export function muxWebm(track: OpusTrack): Uint8Array {
  const header = element(
    [0x1a, 0x45, 0xdf, 0xa3],
    element([0x42, 0x86], [1]),
    element([0x42, 0xf7], [1]),
    element([0x42, 0xf2], [4]),
    element([0x42, 0xf3], [8]),
    element([0x42, 0x82], ascii('webm')),
    element([0x42, 0x87], [4]),
    element([0x42, 0x85], [2])
  )
  const info = element(
    [0x15, 0x49, 0xa9, 0x66],
    element([0x2a, 0xd7, 0xb1], uint(1_000_000, 4)), // tempos em milissegundos
    element([0x44, 0x89], float64(track.durationMs)),
    element([0x4d, 0x80], ascii('Salinha')),
    element([0x57, 0x41], ascii('Salinha'))
  )
  const tracks = element([0x16, 0x54, 0xae, 0x6b], trackEntry(track))
  const cluster = element([0x1f, 0x43, 0xb6, 0x75], element([0xe7], [0]), ...track.packets.map(block))
  return concat([header, element([0x18, 0x53, 0x80, 0x67], info, tracks, cluster)])
}
