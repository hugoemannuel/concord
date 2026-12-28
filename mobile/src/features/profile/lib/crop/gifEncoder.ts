// Codificador de GIF animado (sem dependência), igual ao do desktop. O recorte precisa manter a animação e o
// Skia só devolve imagem parada; então os quadros recortados são escritos aqui. Índice 0 = transparência.
import type { GifPatch } from './gifDelta'
import type { Color } from './gifQuantize'

/** Atraso abaixo de 20 ms é tratado como 100 ms por quem mostra; fixa o piso. */
const MIN_DELAY_MS = 20
const MIN_CODE_SIZE = 8
const CLEAR = 1 << MIN_CODE_SIZE
const END = CLEAR + 1
const MAX_CODES = 4096
const MAX_BLOCK = 255

/** Bytes que crescem conforme se escreve. */
export class ByteSink {
  private bytes = new Uint8Array(1 << 16)
  length = 0

  push(byte: number): void {
    if (this.length === this.bytes.length) {
      const bigger = new Uint8Array(this.bytes.length * 2)
      bigger.set(this.bytes)
      this.bytes = bigger
    }
    this.bytes[this.length++] = byte
  }

  word(n: number): void {
    this.push(n & 0xff)
    this.push((n >> 8) & 0xff)
  }

  all(values: readonly number[]): void {
    for (const value of values) this.push(value)
  }

  set(at: number, byte: number): void {
    this.bytes[at] = byte
  }

  done(): Uint8Array {
    return this.bytes.slice(0, this.length)
  }
}

/** Códigos de largura variável, do bit menos significativo, já em sub-blocos de até 255 bytes. */
class CodeWriter {
  private acc = 0
  private bits = 0
  private start: number

  constructor(private readonly sink: ByteSink) {
    this.start = sink.length
    sink.push(0)
  }

  private byte(value: number): void {
    if (this.sink.length - this.start - 1 === MAX_BLOCK) this.nextBlock()
    this.sink.push(value)
  }

  private nextBlock(): void {
    this.sink.set(this.start, this.sink.length - this.start - 1)
    this.start = this.sink.length
    this.sink.push(0)
  }

  write(code: number, size: number): void {
    this.acc |= code << this.bits
    this.bits += size
    while (this.bits >= 8) {
      this.byte(this.acc & 0xff)
      this.acc >>>= 8
      this.bits -= 8
    }
  }

  finish(): void {
    if (this.bits > 0) this.byte(this.acc & 0xff)
    // O último bloco fecha com o tamanho dele; o bloco vazio que vem depois é o terminador.
    this.nextBlock()
  }
}

// Dicionário do LZW: código do prefixo + pixel → código novo (0 = ainda não existe).
const dict = new Uint16Array(MAX_CODES << 8)

function lzwCompress(indices: Uint8Array, sink: ByteSink): void {
  const out = new CodeWriter(sink)
  dict.fill(0)
  let next = END + 1
  let size = MIN_CODE_SIZE + 1
  out.write(CLEAR, size)
  let prefix = indices[0]
  for (let i = 1; i < indices.length; i++) {
    const key = (prefix << 8) | indices[i]
    const found = dict[key]
    if (found !== 0) {
      prefix = found
      continue
    }
    out.write(prefix, size)
    if (next < MAX_CODES) {
      dict[key] = next++
      if (next > 1 << size && size < 12) size++
    } else {
      out.write(CLEAR, size)
      dict.fill(0)
      next = END + 1
      size = MIN_CODE_SIZE + 1
    }
    prefix = indices[i]
  }
  out.write(prefix, size)
  out.write(END, size)
  out.finish()
}

const ascii = (text: string): number[] => Array.from(text, (c) => c.charCodeAt(0))

/** Cabeçalho, paleta (a posição 0 é a transparência) e o laço infinito. */
export function writeHeader(sink: ByteSink, width: number, height: number, palette: Color[]): void {
  sink.all(ascii('GIF89a'))
  sink.word(width)
  sink.word(height)
  sink.all([0xf7, 0, 0, 0, 0, 0])
  for (let i = 0; i < 255; i++) sink.all(palette[i] ?? [0, 0, 0])
  sink.all([0x21, 0xff, 0x0b, ...ascii('NETSCAPE2.0'), 3, 1, 0, 0, 0])
}

/** Disposal 1 (fica na tela) ou 2 (limpa), sempre com transparência no índice 0. */
const KEEP = 0x05
const CLEAR_AFTER = 0x09

export function writeFrame(sink: ByteSink, patch: GifPatch): void {
  sink.all([0x21, 0xf9, 4, patch.keep ? KEEP : CLEAR_AFTER])
  sink.word(Math.round(Math.max(MIN_DELAY_MS, patch.delayMs) / 10))
  sink.all([0, 0, 0x2c])
  for (const n of [patch.left, patch.top, patch.width, patch.height]) sink.word(n)
  sink.all([0, MIN_CODE_SIZE])
  lzwCompress(patch.indices, sink)
}

export function writeEnd(sink: ByteSink): void {
  sink.push(0x3b)
}
