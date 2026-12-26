import { hevcOfferRefused } from './hevcReceive'
import { lostDecoder, type DecodeFailure } from './screenDecodeRecovery'
import { isBasicRenderDriver, screenGpu } from './screenGpu'

// O H.265 de uma live chegou e não abriu neste aparelho (screenDecodeRecovery):
// a telemetria da live leva o evento `decoder_falhou`, com o que o app fez. Se nem
// um decodificador novo da placa abriu, o processo principal grava a marca, e a próxima
// abertura não anuncia o H.265 para receber. Sem aviso na tela por enquanto (texto
// de UI precisa de aprovação). Ver docs/adr/0073 e 0139.

interface HevcFailureApi {
  hevcDecodeFailed(): void
}

/** A falha e o que o app fez com ela (screenReception). */
export type HevcFailure = Pick<DecodeFailure, 'rates' | 'cardFails'> & {
  action: 'reassinou' | 'passou para a reserva' | 'espera a própria live'
}

/** streamerId → detalhe do evento, até a próxima amostra (ou o fim) da live levar. */
const pending = new Map<string, { detail: string; at: number }>()

/** A telemetria lê a cada 20 s: o que ninguém levou nisso é de uma live que já acabou. */
const PENDING_MAX_MS = 2 * 60_000

const decimal = (value: number): string =>
  value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

const LOST = { caiu: 'decodificador caiu', sem: 'sem decodificador' } as const

export function hevcFailureDetail({ rates, action }: HevcFailure): string {
  const lost = lostDecoder(rates.decoder)
  const seen = `h265: ${decimal(rates.receivedFps)} chegam, ${decimal(rates.decodedFps)} decodificados por segundo`
  const refused = hevcOfferRefused() ? ['oferta sem H.265 recusada'] : []
  return [seen, ...(lost ? [LOST[lost]] : []), action, ...refused].join('; ')
}

const appApi = (): HevcFailureApi | undefined =>
  typeof window === 'undefined' ? undefined : window.api?.screenShare

/**
 * false = não conta: com o driver de vídeo fora do ar nada decodifica na
 * placa, e a marca tiraria o H.265 de uma placa boa.
 */
export function reportHevcDecodeFailure(
  streamerId: string,
  failure: HevcFailure,
  gpu = screenGpu(),
  api: HevcFailureApi | undefined = appApi()
): boolean {
  if (isBasicRenderDriver(gpu)) return false
  if (failure.cardFails) api?.hevcDecodeFailed()
  const detail = hevcFailureDetail(failure) + (api ? '' : ' (navegador, sem marca)')
  pending.set(streamerId, { detail, at: Date.now() })
  return true
}

/** O evento da live desse streamer (telemetryReporter); leva e limpa. */
export function takeHevcDecodeFailure(streamerId: string): string | null {
  const entry = pending.get(streamerId)
  pending.delete(streamerId)
  return entry && Date.now() - entry.at <= PENDING_MAX_MS ? entry.detail : null
}
