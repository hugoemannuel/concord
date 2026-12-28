import type { ReactNode } from 'react'

/** Host de verdade do link (em punycode: "аpple.com" cirílico aparece xn--…). */
function hostOf(href: string): string {
  try {
    return new URL(href).host
  } catch {
    return href
  }
}

/**
 * Link de uma mensagem. Abre no navegador de fora: na web pelo target="_blank";
 * no app o mesmo target cai no setWindowOpenHandler, que só deixa passar
 * http/https. O de uma tela da Salinha abre no próprio app (useAppLinkClicks).
 * Parar o mouse mostra o host de verdade.
 */
export default function SafeLink({
  href,
  children,
  className = 'text-link hover:underline'
}: {
  /** Já conferido (safeHref). */
  href: string
  children: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={hostOf(href)}
      // Isolado e sempre da esquerda para a direita: um U+202E antes do
      // link não inverte o endereço na tela.
      dir="ltr"
      style={{ unicodeBidi: 'isolate' }}
      className={className}
    >
      {children}
    </a>
  )
}
