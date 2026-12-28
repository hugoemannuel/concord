import type { CallQuality } from './connectionQuality'
import type { MicProcessing } from './micProcessing'
import type { PublishAllowed } from './publishPermissions'
import type { ScreenQuality } from './screenQuality'
import type { RemoteVolumes } from './userVolume'

/**
 * `replaced`: a mesma conta entrou na chamada em outro aparelho e o LiveKit tirou este (DUPLICATE_IDENTITY).
 * `removed`: um moderador me tirou da chamada.
 */
export type MediaConnection = 'connected' | 'reconnecting' | 'disconnected' | 'replaced' | 'removed'

/**
 * A mídia da chamada (LiveKit). Porta: só `livekitMedia.ts` fala com o SDK; o resto do app e os testes usam esta
 * interface (ADR 0023).
 */
export interface CallMedia {
  connect(url: string, token: string): Promise<void>
  disconnect(): Promise<void>
  /** Liga ou desliga o microfone; rejeita se o sistema negou a permissão. */
  setMicEnabled(on: boolean): Promise<void>
  /** Supressão de ruído, eco e ganho do microfone: guarda para a próxima captura e, com ele aberto, reinicia na hora. */
  setMicProcessing(options: MicProcessing): Promise<void>
  /** Liga ou desliga o áudio que chega (fone). */
  setListening(on: boolean): void
  /** O volume de cada voz e de cada transmissão, só para mim; o fone desligado continua silenciando todo mundo. */
  setVolumes(volumes: RemoteVolumes): void
  /** As saídas de som ligadas agora ('speaker', 'earpiece', 'headset', 'bluetooth') e a troca entre elas. */
  audioOutputs(): Promise<string[]>
  selectAudioOutput(output: string): Promise<void>
  /** Liga ou desliga a transmissão da minha tela (o sistema pede a permissão de captura); rejeita se ela for negada. */
  setScreenShareEnabled(on: boolean): Promise<void>
  /** Resolução e quadros da minha transmissão: guarda para a próxima e muda a que está no ar. */
  setScreenQuality(quality: ScreenQuality): void
  /**
   * Leva o som do aparelho junto com a tela, por uma segunda conexão (docs/adr/0122); acaba sozinho com a transmissão.
   * Devolve false se este aparelho não deixa capturar o som.
   */
  shareScreenAudio(url: string, token: string): Promise<boolean>
  /** Liga ou desliga a minha câmera; rejeita se o sistema negou ou a câmera está ocupada. */
  setCameraEnabled(on: boolean): Promise<void>
  /** Troca entre a câmera da frente e a de trás. */
  flipCamera(): Promise<void>
  /** Quem está com a câmera ligada agora (ids das pessoas, eu inclusive). */
  onCameras(listener: (userIds: string[]) => void): () => void
  /** Quem está transmitindo a tela agora (ids das pessoas, eu inclusive). */
  onScreens(listener: (userIds: string[]) => void): () => void
  /** Começa ou para de receber a transmissão de alguém (só o que se assiste consome rede). */
  watchScreen(userId: string, on: boolean): void
  /** Quem está na sala de mídia agora: identidade -> nome (o Maestro só aparece aqui). */
  onPeers(listener: (peers: Record<string, string>) => void): () => void
  onSpeakers(listener: (userIds: string[]) => void): () => void
  /** A qualidade da conexão de alguém mudou (eu inclusive, pelo meu id). */
  onQuality(listener: (userId: string, quality: CallQuality) => void): () => void
  /** O que as permissões do canal me deixam publicar: ao entrar e quando mudam no meio da chamada. */
  onPermissions(listener: (allowed: PublishAllowed) => void): () => void
  /** `expected`: o servidor tirou da sala ou ela acabou (não é queda de rede; a telemetria não conta). */
  onConnection(listener: (state: MediaConnection, info?: { expected: boolean }) => void): () => void
}
