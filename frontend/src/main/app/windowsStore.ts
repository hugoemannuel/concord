// Pacote da Microsoft Store (MSIX/AppX, docs/adr/0106-pacote-da-microsoft-store.md):
// quem instala, atualiza, registra o salinha:// e inicia com o Windows é o
// sistema, pelo manifesto do pacote (frontend/build/appx-manifest.xml). Puro
// para poder testar.

/** O app roda de dentro de um pacote MSIX/AppX (process.windowsStore do Electron). */
export function isWindowsStore(
  proc: { platform: string; windowsStore?: boolean } = process
): boolean {
  return proc.platform === 'win32' && proc.windowsStore === true
}

/** Página "Downloads e atualizações" da Microsoft Store. */
export const STORE_UPDATES_URL = 'ms-windows-store://downloadsandupdates'

/** ID do produto na loja (Partner Center → Identidade do produto), ex.: 9NBLGGH4R32N. */
const PRODUCT_ID = /^[0-9A-Z]{12}$/

/** Página do app na loja; sem o ID do produto, a de downloads e atualizações. */
export function storePageUrl(productId: string): string {
  const id = productId.trim().toUpperCase()
  return PRODUCT_ID.test(id) ? `ms-windows-store://pdp/?ProductId=${id}` : STORE_UPDATES_URL
}
