// Cópia do desktop (frontend/src/renderer/src/features/chat/lib/markdown): mantenha os dois iguais.
// Um link com rótulo pode esconder para onde vai. Aqui se compara o que a
// pessoa lê com o endereço de verdade.
import type { MdInline } from './types'

/** ok: link comum; show-host: link com o site de verdade ao lado; fake: fica só o texto. */
export type LabelTrust = 'ok' | 'show-host' | 'fake'

const WITH_SCHEME = /(?:https?:\/\/|www\.)([\p{L}\p{N}.-]+)/giu
const DOMAIN = /(?:[\p{L}\p{N}-]+\.)+\p{L}{2,}/giu

/** Sem caracteres invisíveis nem parecidos com o ponto, que mudariam o que se lê. */
const visible = (text: string): string => text.replace(/\p{Cf}/gu, '').normalize('NFKC').toLowerCase()

const isHost = (named: string, host: string): boolean => {
  const name = named.replace(/^www\./, '').replace(/[.-]+$/, '')
  return host === name || host.endsWith(`.${name}`)
}

/** `text` já é o que aparece na tela, sem marcas nem escapes; `href` já passou pelo safeHref. */
export function labelTrust(text: string, href: string): LabelTrust {
  const host = new URL(href).hostname
  const shown = visible(text)
  if ([...shown.matchAll(WITH_SCHEME)].some((m) => !isHost(m[1], host))) return 'fake'
  return [...shown.matchAll(DOMAIN)].some((m) => !isHost(m[0], host)) ? 'show-host' : 'ok'
}

/** O texto que os trechos mostram. */
export const inlineText = (nodes: MdInline[]): string =>
  nodes.map((n) => ('children' in n ? inlineText(n.children) : n.text)).join('')

export const hostLabel = (href: string): string => ` (${new URL(href).host})`
