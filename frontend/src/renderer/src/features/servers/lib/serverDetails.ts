// Os detalhes que acompanham a lista de servidores: canais, meus cargos e pedidos
// de entrada. Quem os lê avisa aqui quando falham; a lista deixa de valer como
// recente e a volta do foco relê tudo.

const listeners = new Set<() => void>()

/** Um detalhe não veio. 404 não conta: servidor antigo sem a rota, ou que não existe mais. */
export function serverDetailFailed(err: unknown): void {
  if ((err as { status?: number } | null)?.status === 404) return
  listeners.forEach((listener) => listener())
}

export function onServerDetailFailed(listener: () => void): () => void {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
