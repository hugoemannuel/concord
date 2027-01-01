/** O que segura o voltar de uma tela: devolve true quando já resolveu (a tela fica). */
export type BackStep = () => boolean

export interface BackSteps {
  /** Entra na fila; devolve como sair dela. */
  add: (step: BackStep) => () => void
  /** Do mais novo ao mais antigo, como o BackHandler: true = alguém resolveu e a tela fica. */
  run: BackStep
}

/** Os passos de voltar de uma tela (rascunho por salvar, subtela aberta), para o dedo respeitar o mesmo que o botão do Android. */
export function createBackSteps(): BackSteps {
  let steps: BackStep[] = []
  return {
    add: (step) => {
      steps = [step, ...steps]
      return () => {
        steps = steps.filter((s) => s !== step)
      }
    },
    run: () => steps.some((step) => step())
  }
}
