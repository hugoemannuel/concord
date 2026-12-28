import type { Plugin } from '../api/plugins'

/** A versão que o time precisa olhar: a que espera decisão ou, sem pedido, a última. */
export const versionToSee = (p: Pick<Plugin, 'review_version' | 'version'>): number => p.review_version ?? p.version

/** O que está em jogo na decisão (o texto do cartão de revisão do desktop, ReviewCard.tsx). */
export function versionText(p: Plugin): string {
  if (p.source === 'url') return `Página de fora: ${p.panel_url}`
  if (p.status === 'approved' && p.review_version !== null) {
    return `Versão ${p.review_version} quer entrar no lugar da ${p.live_version}, que está na vitrine.`
  }
  return `Versão ${versionToSee(p)}.`
}
