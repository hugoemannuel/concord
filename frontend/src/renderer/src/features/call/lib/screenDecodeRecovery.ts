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
  /** Decodificados / chegando: até isso é "quase nada". */
  maxDecodedRatio: 0.2,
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
  /** Saiu imagem desde a última tentativa. */
  opened: boolean
}

export interface DecodeFailure {
  /** 1 = a primeira vez; até DECODE_RECOVERY.maxAttempts. */
  attempt: number
  /** Vale uma assinatura nova (cria outro decodificador)? Senão, só sem o H.265. */
  renewable: boolean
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

/** Outra assinatura da mesma live: espera o quadro-chave de novo; as tentativas ficam. */
export const newSubscription = (state: DecodeRecoveryState): DecodeRecoveryState => ({
  ...state,
  seen: 0,
  streak: 0
})

const isHevc = (rates: ReceiveRates | null): rates is ReceiveRates => rates?.codec === 'h265'

const NONE = 'NullVideoDecoder'

/** null = decodificando; 'caiu' = o da placa morreu; 'sem' = não há da placa para criar. */
export function lostDecoder(decoder: string): 'caiu' | 'sem' | null {
  if (!decoder.includes(NONE)) return null
  return decoder === NONE ? 'sem' : 'caiu'
}

const isStalled = (rates: ReceiveRates): boolean =>
  rates.receivedFps >= DECODE_RECOVERY.minReceivedFps &&
  rates.decodedFps <= rates.receivedFps * DECODE_RECOVERY.maxDecodedRatio &&
  rates.lossRatio < DECODE_RECOVERY.maxLossRatio

/** Leitura sem falha: conta a imagem boa, e minutos dela devolvem as tentativas. */
function healthy(state: DecodeRecoveryState, rates: ReceiveRates | null): DecodeRecoveryState {
  // Sem medida ou com a tela parada na origem: não diz nada do decodificador.
  const image = rates !== null && rates.decodedFps > 0
  const good = state.good + (image ? 1 : 0)
  return {
    seen: state.seen + 1,
    streak: 0,
    good,
    attempts: good >= DECODE_RECOVERY.forgetAfter ? 0 : state.attempts,
    opened: state.opened || image
  }
}

/** Uma leitura (null = não mediu). `failure` = hora de tentar outra coisa. */
export function decodeRecoveryTick(
  state: DecodeRecoveryState,
  rates: ReceiveRates | null
): { state: DecodeRecoveryState; failure: DecodeFailure | null } {
  if (!isHevc(rates)) return { state: healthy(state, rates), failure: null }
  const lost = rates.receivedFps > 0 ? lostDecoder(rates.decoder) : null
  if (!lost && !isStalled(rates)) return { state: healthy(state, rates), failure: null }

  const seen = state.seen + 1
  const streak = seen > DECODE_RECOVERY.warmup ? state.streak + 1 : 0
  const waiting = !lost && streak < DECODE_RECOVERY.readings
  if (waiting || state.attempts >= DECODE_RECOVERY.maxAttempts)
    return { state: { ...state, seen, streak, good: 0 }, failure: null }

  const attempt = state.attempts + 1
  const renewable = attempt === 1 && lost !== 'sem'
  const cardFails = attempt > 1 && !state.opened && lost !== 'sem'
  return {
    state: { ...initialDecodeRecovery(), attempts: attempt },
    failure: { attempt, renewable, cardFails, rates }
  }
}
