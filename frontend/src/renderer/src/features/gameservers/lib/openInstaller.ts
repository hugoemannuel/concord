/**
 * Abre o link do instalador fora do app. No Electron o setWindowOpenHandler do
 * main manda para o navegador (só http/https); na web, abre em outra aba.
 */
export function openInstaller(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer')
}
