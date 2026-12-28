// URLs do avatar e do banner. O backend guarda "/api/profile-media/<uuid>" e,
// como o hash do Discord, "a_<uuid>" quando anima. "/static" entrega o
// primeiro quadro (ou a própria imagem, se ela não anima).

/** Prévia local (arquivo escolhido e ainda não salvo). */
const isLocal = (url: string): boolean => /^(blob:|data:)/.test(url)

export function isAnimatedMedia(url: string | null | undefined): boolean {
  if (!url || isLocal(url)) return false
  const last = url.split('?')[0].split('/').filter(Boolean).pop() ?? ''
  return last.startsWith('a_')
}

function withStaticSuffix(url: string): string {
  const qIndex = url.indexOf('?')
  if (qIndex === -1) return `${url}/static`
  return `${url.slice(0, qIndex)}/static${url.slice(qIndex)}`
}

/** Até este lado (px) a versão pequena de 96 px serve, mesmo em tela de alta densidade. */
export const SMALL_MEDIA_MAX = 48

/** Pede a versão pequena da foto. Um servidor antigo ignora o size e manda a original. */
function withSmallSize(url: string): string {
  return url.startsWith('/api/profile-media/') ? `${url}${url.includes('?') ? '&' : '?'}size=96` : url
}

/**
 * Endereço para o <img>. `animate: false` pede o quadro parado de uma mídia animada;
 * imagem que não anima (ou prévia local) volta como está. `small: true` pede a versão
 * pequena, para as listas (o que está animando vem inteiro). `apiBase` é o
 * API_BASE_URL: "http://host/api" no desktop, "/api" no navegador (mesma
 * origem). A URL salva já começa com /api.
 */
export function profileMediaSrc(
  url: string | null | undefined,
  apiBase: string,
  { animate = true, small = false }: { animate?: boolean; small?: boolean } = {}
): string | null {
  if (!url) return null
  if (isLocal(url) || /^https?:\/\//.test(url)) return url
  const animated = isAnimatedMedia(url)
  const still = !animate && animated ? withStaticSuffix(url) : url
  const path = small && !(animate && animated) ? withSmallSize(still) : still
  const origin = /^https?:\/\//.test(apiBase) ? new URL(apiBase).origin : ''
  return `${origin}${path}`
}

/** Banner sem imagem nem cor escolhida (o cartão do próprio perfil, fora de servidor). */
export const DEFAULT_BANNER = 'linear-gradient(135deg, #5865f2, #8b5cf6)'
