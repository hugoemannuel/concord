import type { ReceiveRates } from './screenReceiveRates'

// O H.265 chega e o decodificador deste aparelho não abre: quando tentar de novo e
// quando desistir. O Chromium não tem decodificador de H.265 no processador: se o da
// placa cai, entra no lugar o NullVideoDecoder, que engole os quadros calado, e a
// imagem só volta com uma assinatura nova. Se quem caiu foi o processo de vídeo do
// Windows, nem com ela: esta janela não cria mais nenhum da placa até recarregar.
// Puro. Quem age é o screenReception. Ver docs/adr/0139.

export const DECODE_RECOVERY = {
  /** Leituras (2 s cada) do começo que não contam: esperando o primeiro quadro-chave. */
  warmup: 3,
  /** Leituras seguidas com o decodificador parado para agir (~6 s). */
  readings: 3,
  /** Quadros chegando por segundo: abaixo disso a live pode estar parada na origem. */
  minReceivedFps: 5,
  /** Decodificados por segundo: até isso é "quase nada". Acima, é só lento (screenDecodeOverload). */
  maxDecodedFps: 1,
  /** Perda de pacotes: acima disso a culpa pode ser da rede, não do decodificador. */
  maxLossRatio: 0.02,
  /** Leituras boas sem nenhuma falha no meio (5 min) que devolvem as tentativas. */
  forgetAfter: 150,
  maxAttempts: 3
} as const

export interface DecodeRecoveryState {
  seen: number
  /** Leituras seguidas com o decodificador parado. */
  streak: number
  /** Leituras com imagem desde a última falha. */
  good: number
  attempts: number
  /** Saiu imagem em H.265 desde a última tentativa. */
  opened: boolean
}

export interface DecodeFailure {
  /** Qual tentativa seria esta (1 = a primeira vez). */
  attempt: number
  lost: LostDecoder
  /** A tentativa anterior trouxe imagem por um tempo. */
  opened: boolean
  /** A placa criou um decodificador novo e nem ele abriu nada: é ela que não dá conta. */
  cardFails: boolean
  rates: ReceiveRates
}

export const initialDecodeRecovery = (): DecodeRecoveryState => ({
  seen: 0,
  streak: 0,
  good: 0,
  attempts: 0,
  opened: false
})

/** O app agiu na falha: gasta uma tentativa. Se não agiu, a falha volta na leitura seguinte. */
export const attempted = (state: DecodeRecoveryState): DecodeRecoveryState => ({
  ...initialDecodeRecovery(),
  attempts: state.attempts + 1
})

/** Outra assinatura da mesma live: espera o quadro-chave de novo; as tentativas ficam. */
export const newSubscription = (state: DecodeRecoveryState): DecodeRecoveryState => ({
  ...state,
  seen: 0,
  streak: 0
})

const isHevc = (rates: ReceiveRates | null): rates is ReceiveRates => rates?.codec === 'h265'

const NONE = 'NullVideoDecoder'

/** null = decodificando; 'caiu' = o da placa morreu; 'sem' = não há da placa para criar. */
type LostDecoder = 'caiu' | 'sem' | null

export function lostDecoder(decoder: string): LostDecoder {
  if (!decoder.includes(NONE)) return null
  return decoder === NONE ? 'sem' : 'caiu'
}

const isStalled = (rates: ReceiveRates): boolean =>
  rates.receivedFps >= DECODE_RECOVERY.minReceivedFps &&
  rates.decodedFps <= DECODE_RECOVERY.maxDecodedFps &&
  rates.lossRatio < DECODE_RECOVERY.maxLossRatio

/** Sai imagem de verdade: um quadro perdido a cada 2 s não conta, uma tela parada a 1 fps sim. */
const showsImage = (rates: ReceiveRates): boolean =>
  rates.decodedFps > Math.min(DECODE_RECOVERY.maxDecodedFps, rates.receivedFps / 2)

/** Leitura sem falha: conta a imagem boa, e minutos dela devolvem as tentativas. */
function healthy(state: DecodeRecoveryState, rates: ReceiveRates | null): DecodeRecoveryState {
  // Sem medida ou com a tela parada na origem: não diz nada do decodificador.
  const image = rates !== null && showsImage(rates)
  const good = state.good + (image ? 1 : 0)
  return {
    seen: state.seen + 1,
    streak: 0,
    good,
    attempts: good >= DECODE_RECOVERY.forgetAfter ? 0 : state.attempts,
    opened: state.opened || (image && isHevc(rates))
  }
}

/** Uma leitura (null = não mediu). `failure` = hora de tentar outra coisa (recoveryStep). */
export function decodeRecoveryTick(
  state: DecodeRecoveryState,
  rates: ReceiveRates | null
): { state: DecodeRecoveryState; failure: DecodeFailure | null } {
  if (!isHevc(rates)) return { state: healthy(state, rates), failure: null }
  const lost = rates.receivedFps > 0 ? lostDecoder(rates.decoder) : null
  if (!lost && !isStalled(rates)) return { state: healthy(state, rates), failure: null }

  const seen = state.seen + 1
  const streak = seen > DECODE_RECOVERY.warmup ? state.streak + 1 : 0
  const next = { ...state, seen, streak, good: 0 }
  if (!lost && streak < DECODE_RECOVERY.readings) return { state: next, failure: null }

  const { opened } = state
  const attempt = state.attempts + 1
  const cardFails = attempt > 1 && !opened && lost !== 'sem'
  return { state: next, failure: { attempt, lost, opened, cardFails, rates } }
}

/** A conexão nova sem o H.265: dá para fazer, agora não dá, ou já foi feita. */
export type ReserveState = 'livre' | 'bloqueada' | 'usada'

/**
 * O que fazer com a falha: assinatura nova na primeira vez, e depois a reserva em H.264.
 * Com ela bloqueada, outra assinatura só se a última trouxe imagem; senão espera, porque
 * insistir não muda nada. As assinaturas têm limite, e a reserva só acontece uma vez.
 */
export function recoveryStep(
  { attempt, lost, opened }: Pick<DecodeFailure, 'attempt' | 'lost' | 'opened'>,
  reserve: ReserveState
): 'reassinar' | 'reserva' | 'esperar' {
  const newDecoderHelps = lost !== 'sem'
  if (attempt === 1 && newDecoderHelps) return 'reassinar'
  if (reserve === 'livre') return 'reserva'
  const again = reserve === 'usada' || (opened && newDecoderHelps)
  return again && attempt <= DECODE_RECOVERY.maxAttempts ? 'reassinar' : 'esperar'
}
