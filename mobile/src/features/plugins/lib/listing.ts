// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/listing.ts): mantenha os dois iguais.
import type { Plugin } from '../api/plugins'

export interface ListingView {
  text: string
  action: 'request' | 'cancel' | null
}

/** O que dizer sobre a vitrine e o que o autor pode fazer agora. */
export function listingView(p: Pick<Plugin, 'status' | 'version' | 'live_version' | 'review_version'>): ListingView {
  if (p.review_version !== null) {
    return { text: `O time da Salinha vai conferir a versão ${p.review_version}.`, action: 'cancel' }
  }
  if (p.status !== 'approved') {
    return {
      text: 'Na vitrine, qualquer servidor acha e instala o plugin. O time da Salinha confere antes.',
      action: 'request'
    }
  }
  if (p.version === p.live_version) return { text: 'O plugin está na vitrine, na última versão.', action: null }
  return {
    text: `Na vitrine está a versão ${p.live_version}. A ${p.version} só vale depois que o time aprovar.`,
    action: 'request'
  }
}
