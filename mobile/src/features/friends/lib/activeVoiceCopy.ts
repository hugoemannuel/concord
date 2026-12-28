// Textos do cartão de "Ativo agora" (amigo em canal de voz de servidor), os do desktop
// (frontend/src/renderer/src/features/friends/lib/activeVoiceCopy.ts).

const NO_SERVER = 'Servidor'
const NO_CHANNEL = 'Canal de voz'

const orDefault = (name: string | null | undefined, fallback: string): string => name?.trim() || fallback

/** "Os Brabos · Geral"; sem nome ainda, "Servidor" / "Canal de voz". */
export const voiceCardLine = (serverName: string | null | undefined, channelName: string | null | undefined): string =>
  `${orDefault(serverName, NO_SERVER)} · ${orDefault(channelName, NO_CHANNEL)}`

/** "4 na call". */
export const inCallCount = (n: number): string => `${n} na call`

/** Rótulo do cartão para o leitor de tela. */
export const joinFriendCallLabel = (friendName: string, channelName: string | null | undefined): string => `Entrar na call de ${friendName} em ${orDefault(channelName, NO_CHANNEL)}`
