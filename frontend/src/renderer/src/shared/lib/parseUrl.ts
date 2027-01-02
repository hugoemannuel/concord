/**
 * Texto → URL, ou null se não é um endereço completo. No lugar de `URL.canParse`, que falta no Safari do
 * iOS 16 e no Chrome até o 119 (o Windows 7 e o 8 param no 109): lá ele derruba quem chama.
 */
export function parseUrl(raw: string): URL | null {
  try {
    return new URL(raw)
  } catch {
    return null
  }
}
