import type { ConnectionBanner } from '../../../shared/lib/wsStatus'

/** Os mesmos textos da faixa do desktop (shared/ui/ConnectionBanner.tsx). */
export function bannerText(banner: ConnectionBanner): string {
  switch (banner.kind) {
    case 'offline':
      return 'Você está offline — confira sua internet. O app reconecta sozinho quando ela voltar.'
    case 'lost':
      return `Sem conexão — tentando reconectar… (tentativa ${banner.attempt})`
    case 'restarting':
      return 'Servidor atualizando — volta em instantes…'
    case 'reconnected':
      return 'Reconectado'
  }
}
