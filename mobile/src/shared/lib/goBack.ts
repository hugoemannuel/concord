import type { Href } from 'expo-router'

/** O que o voltar usa do roteador (expo-router). */
export interface BackRouter {
  canGoBack: () => boolean
  back: () => void
  replace: (href: Href) => void
}

/** Volta uma tela; sem nenhuma atrás (abriu por link ou notificação), vai para `fallback`, o início do app. */
export function goBack(router: BackRouter, fallback: Href = '/'): void {
  if (router.canGoBack()) router.back()
  else router.replace(fallback)
}
