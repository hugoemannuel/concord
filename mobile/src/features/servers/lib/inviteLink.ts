// Cópia do desktop (frontend/src/renderer/src/features/servers/lib/inviteLink.ts): mantenha os dois iguais.
/**
 * Links de convite: https://app-salinha.bhrx.com.br/convite/<código> (abre no
 * navegador) e salinha://convite/<código> (abre o app). Puro: o processo main
 * também usa (args do protocolo salinha://). No lugar do código pode vir o link
 * próprio do servidor (/convite/turma-da-bia).
 */

/** Onde o app web mora (o link de convite abre aqui). */
export const INVITE_WEB_ORIGIN = 'https://app-salinha.bhrx.com.br'

/** Protocolo que o app desktop registra no sistema. */
export const INVITE_PROTOCOL = 'salinha'

/** Página de download do app (quando o salinha:// não abre nada). */
export const DOWNLOAD_URL = 'https://salinha.bhrx.com.br'

// Mesmo formato que o backend aceita (validInviteCode), já normalizado: o código
// do convite ou o link próprio do servidor sem os hífens (turma-da-bia vira
// TURMADABIA, e é assim que o servidor o acha).
const CODE = /^[A-Z0-9]{3,25}$/
// Estrito de propósito: o link vem de fora (qualquer site pode abrir). Só letras,
// números e hífen entre eles; nada de query, fragmento, usuário ou porta. A barra
// final é tolerada: o Windows às vezes acrescenta.
const SLUG = '(?=[A-Za-z0-9-]{3,25}/?$)([A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)/?$'
const DEEP_LINK = new RegExp(`^salinha://convite/${SLUG}`, 'i')
const WEB_PATH = new RegExp(`^/convite/${SLUG}`)

/** origin: o app web de outro servidor (servidor próprio) passa o endereço dele. */
export function inviteLink(code: string, origin: string = INVITE_WEB_ORIGIN): string {
  return `${origin}/convite/${code}`
}

export function inviteDeepLink(code: string): string {
  return `${INVITE_PROTOCOL}://convite/${code}`
}

/** Código ou link próprio como as pessoas digitam (minúsculas, espaços, hífens); null se não é. */
export function normalizeInviteCode(input: string): string | null {
  const code = input.replace(/[\s-]/g, '').toUpperCase()
  return CODE.test(code) ? code : null
}

/** salinha://convite/<código> → código; qualquer outra coisa, null. */
export function parseInviteDeepLink(url: string): string | null {
  if (url.length > 64) return null
  const match = DEEP_LINK.exec(url)
  return match ? normalizeInviteCode(match[1]) : null
}

/** O link de convite entre os args do processo (partida a frio ou segunda instância). */
export function findInviteDeepLink(argv: readonly string[]): string | null {
  for (const arg of argv) {
    const code = parseInviteDeepLink(arg)
    if (code) return code
  }
  return null
}

/** O que a pessoa colou em "Entrar com código": código, link do navegador ou do app. */
export function parseInviteInput(input: string): string | null {
  const text = input.trim()
  if (!text) return null
  const fromDeepLink = parseInviteDeepLink(text)
  if (fromDeepLink) return fromDeepLink
  if (text.includes('/convite/')) {
    let url: URL
    try {
      url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`)
    } catch {
      return null
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    const match = WEB_PATH.exec(url.pathname)
    return match ? normalizeInviteCode(match[1]) : null
  }
  return normalizeInviteCode(text)
}

/**
 * Link de convite HTTP(S) que é nosso (clicado dentro do app) → código. Só os
 * nossos endereços: o do app web, o do site de download e as origens extras
 * (o servidor do build, ex.: o PUBLIC_URL sslip.io; no navegador, a própria
 * origem da página). Caminho exatamente /convite/<código>; query e fragmento
 * são ignorados, mas usuário/senha e outras portas não passam. Qualquer outro
 * link devolve null e segue o caminho normal (navegador de fora).
 */
export function parseOwnInviteUrl(
  raw: string,
  extraOrigins: readonly (string | undefined)[] = []
): string | null {
  if (raw.length > 2048) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username || url.password) return null
  const allowed = new Set<string>([new URL(INVITE_WEB_ORIGIN).origin, new URL(DOWNLOAD_URL).origin])
  for (const extra of extraOrigins) {
    if (!extra?.trim()) continue
    try {
      const origin = new URL(extra).origin
      if (origin !== 'null') allowed.add(origin)
    } catch {
      // origem extra inválida (config errada): ignora
    }
  }
  if (!allowed.has(url.origin)) return null
  const match = WEB_PATH.exec(url.pathname)
  return match ? normalizeInviteCode(match[1]) : null
}

/** Código guardado em ?convite= (login e cadastro, para voltar ao convite). */
export function inviteCodeFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('convite')
  return raw ? normalizeInviteCode(raw) : null
}

export function authPathWithInvite(path: '/login' | '/register', code: string | null): string {
  return code ? `${path}?convite=${code}` : path
}
