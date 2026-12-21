/** Passou disso (arrastar o seletor de cor gera centenas de cores), começa de novo. */
const MAX_ENTRIES = 500

/**
 * `build` com o resultado guardado pela chave: a mesma chave devolve o mesmo
 * objeto, e quem compara por referência (memo, seletor do zustand) não redesenha.
 */
export function stableBy<In, Out>(build: (input: In) => Out): (key: string, input: In) => Out {
  const cache = new Map<string, Out>()
  return (key, input) => {
    if (cache.has(key)) return cache.get(key) as Out
    if (cache.size >= MAX_ENTRIES) cache.clear()
    const built = build(input)
    cache.set(key, built)
    return built
  }
}
