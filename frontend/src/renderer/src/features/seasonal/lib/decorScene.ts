// O que entra em cena no tema de Natal, dado o que vale agora (SeasonalDecor). Puro.

/** O que vale agora, lido dos stores. */
export interface DecorState {
  natal: boolean
  /** O editor de tema está mostrando um rascunho. */
  editing: boolean
  snow: boolean
  fun: boolean
  /** Visitante de uma call: não tem a Aparência para desligar nada. */
  visitor: boolean
}

/** O que entra em cena (puro): cada opção desliga a sua parte, e o visitante fica só com o pisca-pisca. */
export function decorScene(s: DecorState): { natal: boolean; snow: boolean; show: boolean } {
  return { natal: s.natal && !s.editing, snow: s.snow && !s.visitor, show: s.fun && !s.visitor }
}
