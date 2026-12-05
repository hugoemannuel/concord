import type { RoomOptions } from 'livekit-client'

/**
 * Opções da sala do LiveKit no app. Sem elas (padrão do SDK) o celular baixava a câmera de cada pessoa sempre na
 * camada mais alta (720p), mesmo num quadro pequeno, e codificava as três camadas da própria câmera mesmo sem
 * ninguém assistindo à de cima: no 4G a banda enchia e o vídeo travava e atrasava.
 * - adaptiveStream: o VideoView informa o tamanho do quadro e o SDK pede ao servidor a camada que cabe nele
 *   (densidade 2 em celular); quadro fora da tela ou app em segundo plano pausa o vídeo.
 * - dynacast: o servidor avisa quais camadas alguém assiste e o celular para de codificar as outras (o desktop já
 *   liga, em call/lib/livekit.ts).
 */
export const CALL_ROOM_OPTIONS: Partial<RoomOptions> = { adaptiveStream: true, dynacast: true }
