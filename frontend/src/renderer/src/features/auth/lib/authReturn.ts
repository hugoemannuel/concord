import { safeAuthorizePath } from '../../oauth/lib/authorizeRequest'
import { authPathWithInvite, inviteCodeFromSearch } from '../../servers/lib/inviteLink'

// Para onde ir depois de entrar ou criar conta, guardado em ?voltar=. O único
// destino possível é o pedido de um programa (/autorizar?…), remontado a partir
// dos parâmetros dele: um link de login nunca leva a outro lugar.

type AuthPath = '/login' | '/register'

export const AUTHORIZE_LOGIN_HINT = 'Entre pra responder ao programa que quer usar a sua conta.'

export function returnPathFromSearch(search: string): string | null {
  return safeAuthorizePath(new URLSearchParams(search).get('voltar'))
}

export function authPathWithReturn(path: AuthPath, returnTo: string): string {
  return `${path}?voltar=${encodeURIComponent(returnTo)}`
}

/** Troca entre login e cadastro sem perder o pedido nem o convite. */
export function authPathFromSearch(path: AuthPath, search: string): string {
  const returnTo = returnPathFromSearch(search)
  if (returnTo) return authPathWithReturn(path, returnTo)
  return authPathWithInvite(path, inviteCodeFromSearch(search))
}

/** Frase embaixo do título do login: por que a pessoa veio parar aqui. */
export function loginHint(search: string): string {
  if (returnPathFromSearch(search)) return AUTHORIZE_LOGIN_HINT
  if (inviteCodeFromSearch(search)) return 'Entre pra aceitar o convite.'
  return 'Com seu e-mail ou nome de usuário.'
}
