import { describe, expect, it } from 'vitest'
import { songTitle } from './songTags'

const bytes = (...parts: (string | number[] | Uint8Array)[]): Uint8Array =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === 'string' ? Array.from(p, (c) => c.charCodeAt(0)) : [...p])))
const be = (value: number, size = 4): number[] => Array.from({ length: size }, (_, i) => (value >> (8 * (size - 1 - i))) & 255)
const le = (value: number): number[] => be(value).reverse()
const syncsafe = (value: number): number[] => [(value >> 21) & 127, (value >> 14) & 127, (value >> 7) & 127, value & 127]
const title = (file: Uint8Array): string | null => songTitle(file.buffer as ArrayBuffer)
const utf8 = (text: string): Uint8Array => new TextEncoder().encode(text)
const utf16 = (text: string): number[] => [0xff, 0xfe, ...Array.from(text).flatMap((c) => [c.charCodeAt(0) & 255, c.charCodeAt(0) >> 8])]

const id3 = (version: number, flags: number, body: Uint8Array): Uint8Array =>
  bytes('ID3', [version, 0, flags], syncsafe(body.length + 10), body, new Array(20).fill(0))

describe('songTitle', () => {
  it('ID3v2.3 em UTF-16, com artista', () => {
    const t = utf16('Evidências')
    const a = utf8('Ana')
    const body = bytes('TPE1', be(a.length + 1), [0, 0, 3], a, 'TIT2', be(t.length + 1), [0, 0, 1], t)
    expect(title(id3(3, 0, body))).toBe('Evidências - Ana')
  })

  it('ID3v2.4 com cabeçalho estendido e quadro grande (tamanho syncsafe)', () => {
    const body = bytes(syncsafe(6), [1, 0], 'APIC', syncsafe(200), [0, 0], new Uint8Array(200).fill(9), 'TIT2', syncsafe(4), [0, 0, 3], 'Uma')
    expect(title(id3(4, 0x40, body))).toBe('Uma')
  })

  it('ID3v2.2 em latin-1', () => {
    expect(title(id3(2, 0, bytes('TT2', be(5, 3), [0], [0x43, 0xe9, 0x75, 0])))).toBe('Céu')
  })

  it('M4A do iTunes', () => {
    const atom = (name: string, ...body: Uint8Array[]): Uint8Array => {
      const inner = bytes(...body)
      return bytes(be(inner.length + 8), name, inner)
    }
    const data = (text: string): Uint8Array => atom('data', bytes([0, 0, 0, 1, 0, 0, 0, 0], utf8(text)))
    const ilst = atom('ilst', atom('\xa9nam', data('Garota')), atom('\xa9ART', data('Tom')))
    const file = bytes(
      atom('ftyp', bytes('M4A ')),
      atom('moov', atom('udta', atom('meta', bytes([0, 0, 0, 0]), ilst)))
    )
    expect(title(file)).toBe('Garota - Tom')
    expect(title(atom('ftyp', bytes('M4A ')))).toBeNull()
  })

  it('comentário Vorbis no Opus e no FLAC', () => {
    const comment = (text: string): Uint8Array => bytes(le(utf8(text).length), utf8(text))
    const vorbis = bytes(le(3), 'enc', le(3), comment('DATE=2001'), comment('Artist=Zé'), comment('TITLE=a=b'))
    expect(title(bytes('OggS', new Array(24).fill(0), 'OpusTags', vorbis))).toBe('a=b - Zé')
    const flac = bytes('fLaC', [0], be(2, 3), [1, 1], [0x84], be(vorbis.length, 3), vorbis)
    expect(title(flac)).toBe('a=b - Zé')
  })

  it('sem metadados ou com o arquivo torto, null', () => {
    expect(title(bytes('RIFF', new Array(40).fill(0)))).toBeNull()
    expect(title(new Uint8Array(0))).toBeNull()
    expect(title(bytes('OggS', new Array(40).fill(0)))).toBeNull()
    expect(title(bytes('fLaC', [0x84, 0, 0, 9], [255, 255, 255, 127]))).toBeNull()
    expect(title(id3(3, 0, bytes('TPE1', be(4), [0, 0, 3], 'Ana')))).toBeNull()
  })
})
