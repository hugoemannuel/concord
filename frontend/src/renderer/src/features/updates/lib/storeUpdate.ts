// App instalado pela Microsoft Store (docs/adr/0106-pacote-da-microsoft-store.md):
// quem atualiza é a loja. O pacote sai de um build próprio (VITE_SALINHA_STORE=1,
// workflow microsoft-store.yml), então o renderer sabe disso já no build.

/** Este renderer é o do pacote da Microsoft Store. */
export function isStoreBuild(flag: string | undefined = import.meta.env.VITE_SALINHA_STORE): boolean {
  return flag === '1'
}

/**
 * "Abrir a Microsoft Store" do modal de versão obrigatória: no pacote da loja o
 * pedido de instalar só abre a página do app lá (updates/storeUpdates.ts no main).
 * Nada de baixar nem de encerrar a chamada: a loja atualiza com o app fechado.
 */
export function openStoreUpdate(): void {
  window.api?.updates?.install()
}
