/**
 * Abre a página de pagamento numa aba nova. Na web, `window.open` depois de um
 * `await` é bloqueado como pop-up: a aba é aberta em branco ainda dentro do
 * clique e recebe a URL quando a recarga fica pronta. No Electron o processo
 * principal manda links https para o navegador do sistema, então não há aba
 * para preparar.
 */
export type Checkout = ((url: string) => void) & {
  /** A recarga falhou: fecha a aba em branco, se houver. */
  cancel: () => void
}

export function prepareCheckout(isWeb: boolean): Checkout {
  if (!isWeb) {
    return Object.assign((url: string) => void window.open(url, '_blank'), { cancel: () => {} })
  }
  const tab = window.open('', '_blank')
  // A página do pagamento não ganha acesso à aba da Salinha.
  if (tab) tab.opener = null
  const go = (url: string): void => {
    if (tab && !tab.closed) tab.location.href = url
    else window.open(url, '_blank')
  }
  return Object.assign(go, { cancel: () => tab?.close() })
}
