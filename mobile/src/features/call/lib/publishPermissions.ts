// O que o LiveKit deixa a pessoa publicar na sala: o servidor monta isso das permissões do canal (falar, transmitir) e
// pode mudar no meio da chamada (cargo novo, silenciado). Cópia do desktop (mediaPermissions.ts e voicePermissions.ts).

export interface PublishAllowed {
  microphone: boolean
  /** Tela e câmera. */
  stream: boolean
}

interface PublishPermission {
  canPublish?: boolean
  canPublishSources?: number[]
}

// TrackSource do protocolo do LiveKit.
const MICROPHONE = 2
const SCREEN = 3

/** Sem permissões conhecidas (ainda não chegaram) assume que pode: se o servidor recusar, a publicação falha e o app avisa. */
function canPublish(perms: PublishPermission | null | undefined, source: number): boolean {
  if (!perms) return true
  if (perms.canPublish === false) return false
  const allowed = perms.canPublishSources ?? []
  return allowed.length === 0 || allowed.includes(source)
}

export const publishAllowed = (perms: PublishPermission | null | undefined): PublishAllowed => ({
  microphone: canPublish(perms, MICROPHONE),
  stream: canPublish(perms, SCREEN)
})

/** Por que não dá para ligar o microfone (null = pode). */
export function micBlockReason({ canSpeak, serverMuted }: { canSpeak: boolean; serverMuted: boolean }): string | null {
  if (serverMuted) return 'Um moderador silenciou você neste servidor.'
  return canSpeak ? null : 'Você não tem permissão para falar neste canal.'
}

/** Por que não dá para transmitir tela ou câmera (null = pode). */
export const streamBlockReason = (canStream: boolean): string | null => (canStream ? null : 'Você não tem permissão para transmitir neste canal.')
