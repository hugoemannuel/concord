/** O que o voltar usa do roteador (expo-router). */
export interface BackRouter {
  canGoBack: () => boolean
  back: () => void
  replace: (href: BackTarget) => void
}

/** Para onde o voltar vai quando não há tela atrás. Lista curta: com o `Href` de todas as rotas o tsc desiste da conta. */
export type BackTarget = '/' | '/configuracoes/bots' | '/propostas'

/** Volta uma tela; sem nenhuma atrás (abriu por link ou notificação), vai para `fallback`, o início do app. */
export function goBack(router: BackRouter, fallback: BackTarget = '/'): void {
  if (router.canGoBack()) router.back()
  else router.replace(fallback)
}
