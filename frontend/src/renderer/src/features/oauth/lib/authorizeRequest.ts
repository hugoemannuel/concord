/**
 * O pedido de um programa (Claude, Cursor...) para usar a conta, como ele chega:
 * /autorizar?<parâmetros> no navegador e salinha://autorizar?<parâmetros> no
 * aplicativo. Puro: o processo main também usa. Nada aqui confere o pedido (quem
 * confere é o servidor); só garante que passam os parâmetros conhecidos e que o
 * destino é sempre a rota interna.
 */

const PARAMS = [
  'response_type',
  'client_id',
  'redirect_uri',
  'scope',
  'state',
  'code_challenge',
  'code_challenge_method',
  'resource'
] as const

export type AuthorizeRequest = Record<(typeof PARAMS)[number], string>

export const AUTHORIZE_PATH = '/autorizar'
const DEEP_LINK = 'salinha://autorizar'
/** O link vem de fora (qualquer site pode abrir): tamanho limitado. */
const MAX_LENGTH = 8192

/** Os parâmetros da URL como vieram (ausente = ""); null sem dizer qual é o programa. */
export function parseAuthorizeSearch(search: string): AuthorizeRequest | null {
  const params = new URLSearchParams(search)
  const request = Object.fromEntries(
    PARAMS.map((name) => [name, params.get(name) ?? ''])
  ) as AuthorizeRequest
  return request.client_id ? request : null
}

function toSearch(request: AuthorizeRequest): string {
  const params = new URLSearchParams()
  for (const name of PARAMS) if (request[name]) params.set(name, request[name])
  return `?${params}`
}

export function authorizePath(request: AuthorizeRequest): string {
  return `${AUTHORIZE_PATH}${toSearch(request)}`
}

export function authorizeDeepLink(request: AuthorizeRequest): string {
  return `${DEEP_LINK}${toSearch(request)}`
}

/**
 * Destino guardado para depois do login. Nunca devolve o texto recebido: lê os
 * parâmetros e monta a rota de novo, então não há como sair do app por aqui.
 */
export function safeAuthorizePath(raw: string | null): string | null {
  if (!raw || raw.length > MAX_LENGTH || !raw.startsWith(`${AUTHORIZE_PATH}?`)) return null
  const request = parseAuthorizeSearch(raw.slice(AUTHORIZE_PATH.length))
  return request && authorizePath(request)
}

/** salinha://autorizar?<parâmetros> → rota interna; qualquer outra coisa, null. */
export function parseAuthorizeDeepLink(url: string): string | null {
  // A barra antes do "?" é tolerada: o Windows às vezes acrescenta.
  const match = /^salinha:\/\/autorizar\/?(\?.*)$/i.exec(url)
  return match && safeAuthorizePath(`${AUTHORIZE_PATH}${match[1]}`)
}

/** O pedido entre os args do processo (partida a frio ou segunda instância). */
export function findAuthorizeDeepLink(argv: readonly string[]): string | null {
  for (const arg of argv) {
    const path = parseAuthorizeDeepLink(arg)
    if (path) return path
  }
  return null
}
