import type { ScreenCodecOptions, ScreenCodecPreference } from './screenCodec'
import type { CodecEncoder, ScreenCodecSupport, ScreenVideoCodec } from './screenCodecSupport'
import type { ScreenSound } from './screenSound'

// Por que a live saiu nesse codec (docs/adr/0032): a preferência, o que a
// placa/navegador codifica no tamanho da live, a camada extra e os codecs
// marcados como "já caiu no processador" neste aparelho. Vira o evento
// codec_escolhido da telemetria. A live nativa (helper Rust) também pode
// anotar a escolha dela aqui.

export interface CodecChoice {
  preference: ScreenCodecPreference
  support: ScreenCodecSupport
  simulcast: boolean
  codec: ScreenCodecOptions
  marked: ScreenVideoCodec[]
  /** De onde veio o som da live (a live nativa não informa). */
  sound?: ScreenSound
  /** O AV1 sem camadas temporais (L1T1), quando o L1T3 não sai na placa (ADR 0074). */
  av1Plain?: CodecEncoder
}

const WHERE: Record<string, string> = { hardware: 'placa', software: 'proc.' }

const where = (encoder: CodecEncoder): string => (encoder ? WHERE[encoder] : '—')

/** "av1 proc. (L1T1 placa)": a resposta sem as camadas só quando é outra. */
function av1Part(choice: CodecChoice): string {
  const plain = choice.av1Plain
  const extra = plain !== undefined && plain !== choice.support.av1 ? ` (L1T1 ${where(plain)})` : ''
  return `av1 ${where(choice.support.av1)}${extra}`
}

/** "auto: h264 + vp8 | av1 —, h265 proc., h264 placa | 720p extra | caiu no proc.: h265 | som: janela" */
export function describeCodecChoice(choice: CodecChoice): string {
  const { support, codec } = choice
  const backup = codec.backupCodec ? ` + ${codec.backupCodec.codec}` : ''
  const parts = [
    `${choice.preference}: ${codec.videoCodec}${backup}`,
    [av1Part(choice), ...(['h265', 'h264'] as const).map((c) => `${c} ${where(support[c])}`)].join(
      ', '
    )
  ]
  if (choice.simulcast) parts.push('720p extra')
  if (choice.marked.length > 0) parts.push(`caiu no proc.: ${choice.marked.join(', ')}`)
  if (choice.sound) parts.push(`som: ${choice.sound}`)
  return parts.join(' | ')
}

/**
 * A live pelo motor nativo (ADR 0031 e 0135): o codec publicado, na placa ou no
 * processador (powerEfficientEncoder do helper; null = ainda não disse). O
 * "nativo:" é o que separa as lives nativas no painel (ADR 0074). `asked`: o codec que a
 * pessoa escolheu em Avançado, se não deixou no automático.
 */
export function describeNativeChoice(
  codec: string,
  hardware: boolean | null,
  sound?: ScreenSound,
  asked: ScreenCodecPreference = 'auto'
): string {
  const place = where(hardware === null ? null : hardware ? 'hardware' : 'software')
  const parts = [`nativo: ${codec} ${place}`]
  if (sound) parts.push(`som: ${sound}`)
  if (asked !== 'auto') parts.push(`pediu: ${asked}`)
  return parts.join(' | ')
}

// A última escolha, até a telemetria levar (fora do callStore).
let pending: string | null = null

export function noteScreenCodecChoice(detail: string): void {
  pending = detail
}

export function takeScreenCodecChoice(): string | null {
  const out = pending
  pending = null
  return out
}
