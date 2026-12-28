import { addBotPath, botIdFromLink } from '../../bots/lib/addBotLink'
import { guestTokenFromUrl } from '../../guests/lib/guestLink'
import { AUTHORIZE_PATH, authorizeHref, safeAuthorizePath } from '../../oauth/lib/authorizeRequest'
import { INVITE_WEB_ORIGIN, parseOwnInviteUrl } from '../../servers/lib/inviteLink'
import { screenPath } from './screenLink'

// Os links nossos que abrem o app: https://<app web>/<rota> (App Links) e salinha://<rota>. Qualquer site ou
// app pode abrir um deles, então só passam as rotas daqui, e o destino é sempre montado de novo, nunca o texto
// recebido. Puro.

/** Tela que o link abre. `needsAccount`: sem ninguém logado, espera o login. */
export interface IncomingLink {
  path: string
  needsAccount: boolean
}

const SCHEME = /^salinha:\/{2,3}/i
const MAX_LENGTH = 8192
const TOKEN = /^[\w-]{1,512}$/
const NOTICE = /^\/aviso\/([\w-]{1,64})\/?$/

/** Páginas do e-mail (confirmar, redefinir) → a tela do app; link sem o código abre a tela dizendo que não vale. */
const EMAIL_PAGES: Record<string, string> = {
  '/verify-email': '/confirmar-email',
  '/reset-password': '/redefinir-senha'
}

/** O link no endereço da web (salinha://convite/X vira https://<app web>/convite/X), só se for nosso. */
function ownUrl(raw: string, serverUrl: string): URL | null {
  if (raw.length > MAX_LENGTH) return null
  let url: URL
  try {
    url = new URL(raw.replace(SCHEME, `${INVITE_WEB_ORIGIN}/`))
  } catch {
    return null
  }
  if (url.username || url.password) return null
  const own = [INVITE_WEB_ORIGIN, serverUrl].some((origin) => new URL(origin).origin === url.origin)
  // Dali em diante só importam o caminho e a busca.
  return own ? new URL(url.pathname + url.search, INVITE_WEB_ORIGIN) : null
}

type Reader = (url: URL) => string | null

function invitePath(url: URL): string | null {
  const code = parseOwnInviteUrl(url.href)
  return code && `/convite/${code}`
}

function botPath(url: URL): string | null {
  const id = botIdFromLink(url.href, INVITE_WEB_ORIGIN)
  return id && addBotPath(id)
}

function noticePath(url: URL): string | null {
  const id = NOTICE.exec(url.pathname)?.[1]
  return id ? `/aviso/${id}` : null
}

function authorizePath(url: URL): string | null {
  const path = safeAuthorizePath(url.pathname.replace(/\/$/, '') === AUTHORIZE_PATH ? AUTHORIZE_PATH + url.search : null)
  return path && authorizeHref(path)
}

function emailPath(url: URL): string | null {
  const page = EMAIL_PAGES[url.pathname.replace(/\/$/, '')]
  if (!page) return null
  const token = url.searchParams.get('token') ?? ''
  return TOKEN.test(token) ? `${page}?token=${token}` : page
}

function guestPath(url: URL): string | null {
  const token = guestTokenFromUrl(url.href, [])
  return token && `/visitante/${token}`
}

const WITH_ACCOUNT: Reader[] = [invitePath, botPath, noticePath, authorizePath, screenPath]
const FOR_ANYONE: Reader[] = [emailPath, guestPath]

const firstPath = (readers: Reader[], url: URL): string | null => {
  for (const read of readers) {
    const path = read(url)
    if (path) return path
  }
  return null
}

/** O endereço do app web sem tela nenhuma (https://<app web>/): a tela inicial. */
export function isHomeLink(raw: string, serverUrl: string): boolean {
  const url = /^https?:/i.test(raw) ? ownUrl(raw, serverUrl) : null
  return url?.pathname === '/' && url.search === ''
}

export function incomingLink(raw: string, serverUrl: string): IncomingLink | null {
  const url = ownUrl(raw, serverUrl)
  if (!url) return null
  const open = firstPath(FOR_ANYONE, url)
  if (open) return { path: open, needsAccount: false }
  const path = firstPath(WITH_ACCOUNT, url)
  return path ? { path, needsAccount: true } : null
}
