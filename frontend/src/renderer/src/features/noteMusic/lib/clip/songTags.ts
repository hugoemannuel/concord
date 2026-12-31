// O nome da música nos metadados do arquivo: ID3 (MP3), iTunes (M4A) e
// comentário Vorbis (OGG, Opus e FLAC). Só título e artista; arquivo torto
// nunca lança: vira null e quem chama usa o nome do arquivo.

interface Tags {
  title?: string
  artist?: string
}

const ENCODINGS = ['iso-8859-1', 'utf-16', 'utf-16be', 'utf-8']

const text = (bytes: Uint8Array, encoding = 'utf-8'): string =>
  new TextDecoder(encoding).decode(bytes).replace(/\0+$/, '').split('\0')[0].trim()

const ascii = (bytes: Uint8Array, at: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(at, at + length))

/** Inteiro big-endian; `bits` 7 é o "syncsafe" do ID3. */
function readInt(bytes: Uint8Array, at: number, size: number, bits = 8): number {
  let value = 0
  for (let i = 0; i < size; i++) value = value * 2 ** bits + (bytes[at + i] ?? 0)
  return value
}

const ID3_FIELDS: Record<string, keyof Tags> = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist' }

function id3Tags(bytes: Uint8Array): Tags {
  const tags: Tags = {}
  const version = bytes[3]
  // O ID3v2.2 tem nome e tamanho de 3 bytes e nenhuma marca.
  const [idSize, headSize] = version === 2 ? [3, 6] : [4, 10]
  const end = Math.min(bytes.length, 10 + readInt(bytes, 6, 4, 7))
  const extended = version > 2 && (bytes[5] & 0x40) !== 0
  let at = 10
  if (extended) at += version === 4 ? readInt(bytes, 10, 4, 7) : 4 + readInt(bytes, 10, 4)
  while (at + headSize < end && bytes[at] !== 0) {
    const size = readInt(bytes, at + idSize, idSize, version === 4 ? 7 : 8)
    const field = ID3_FIELDS[ascii(bytes, at, idSize)]
    const body = bytes.subarray(at + headSize, Math.min(end, at + headSize + size))
    if (field && body.length > 1) tags[field] = text(body.subarray(1), ENCODINGS[body[0]])
    at += headSize + size
  }
  return tags
}

/** Os átomos entre `from` e `to`: nome e conteúdo. */
function* atoms(bytes: Uint8Array, from: number, to: number): Generator<{ name: string; from: number; to: number }> {
  let at = from
  while (at + 8 <= to) {
    const size = readInt(bytes, at, 4)
    if (size < 8) return
    yield { name: ascii(bytes, at + 4, 4), from: at + 8, to: Math.min(to, at + size) }
    at += size
  }
}

const MP4_PATH = ['moov', 'udta', 'meta', 'ilst']
const MP4_FIELDS: Record<string, keyof Tags> = { '\xa9nam': 'title', '\xa9ART': 'artist' }

function mp4Tags(bytes: Uint8Array): Tags {
  let range = { from: 0, to: bytes.length }
  for (const name of MP4_PATH) {
    const found = [...atoms(bytes, range.from, range.to)].find((a) => a.name === name)
    if (!found) return {}
    // O "meta" tem 4 bytes de versão antes dos filhos.
    range = { from: found.from + (name === 'meta' ? 4 : 0), to: found.to }
  }
  const tags: Tags = {}
  for (const item of atoms(bytes, range.from, range.to)) {
    const field = MP4_FIELDS[item.name]
    // Dentro do item, o átomo "data": 8 bytes de cabeçalho, 8 de tipo e idioma.
    if (field) tags[field] = text(bytes.subarray(item.from + 16, item.to))
  }
  return tags
}

const VORBIS_SEARCH = 64 * 1024

/** Onde o comentário Vorbis começa: depois da marca do Opus, do Vorbis ou do bloco 4 do FLAC. */
function vorbisStart(bytes: Uint8Array): number {
  if (ascii(bytes, 0, 4) === 'fLaC') {
    let at = 4
    while (at + 4 < bytes.length && (bytes[at] & 0x7f) !== 4) at += 4 + readInt(bytes, at + 1, 3)
    return at + 4
  }
  const head = new TextDecoder('iso-8859-1').decode(bytes.subarray(0, VORBIS_SEARCH))
  const opus = head.indexOf('OpusTags')
  if (opus >= 0) return opus + 8
  const vorbis = head.indexOf('\x03vorbis')
  return vorbis >= 0 ? vorbis + 7 : -1
}

function vorbisTags(bytes: Uint8Array): Tags {
  const start = vorbisStart(bytes)
  if (start < 0) return {}
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let at = start + 4 + view.getUint32(start, true)
  const count = view.getUint32(at, true)
  at += 4
  const tags: Tags = {}
  for (let i = 0; i < count && !(tags.title && tags.artist); i++) {
    const size = view.getUint32(at, true)
    const [key, ...value] = text(bytes.subarray(at + 4, at + 4 + size)).split('=')
    const name = key.toLowerCase()
    if (name === 'title' || name === 'artist') tags[name] = value.join('=').trim()
    at += 4 + size
  }
  return tags
}

function readTags(bytes: Uint8Array): Tags {
  if (ascii(bytes, 0, 3) === 'ID3') return id3Tags(bytes)
  if (ascii(bytes, 4, 4) === 'ftyp') return mp4Tags(bytes)
  if (['OggS', 'fLaC'].includes(ascii(bytes, 0, 4))) return vorbisTags(bytes)
  return {}
}

/** "Título - Artista", só o título, ou null. */
export function songTitle(file: ArrayBuffer): string | null {
  try {
    const { title, artist } = readTags(new Uint8Array(file))
    if (!title) return null
    return artist ? `${title} - ${artist}` : title
  } catch {
    return null
  }
}
