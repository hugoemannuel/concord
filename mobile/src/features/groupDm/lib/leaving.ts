// Grupos de que eu mesmo estou saindo: o conversation:remove deles não é "fui removido" (o Sair já volta).
const leaving = new Set<string>()

export const markLeaving = (id: string): void => void leaving.add(id)

/** true uma vez para cada saída marcada. */
export function consumeLeaving(id: string): boolean {
  return leaving.delete(id)
}
