// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/lib/flow.ts): mantenha os dois iguais.
import type { WelcomeAnswers, WelcomeView } from '../api/boasVindas'
import { isStaleWelcome, welcomeErrorMessage } from './errors'
import { finishesHere, type WelcomeMode, type WelcomeStep } from './steps'

// O que o botão principal faz em cada passo, sem React: quem fala com o servidor e
// guarda o estado vem de fora.

export interface FlowInput {
  steps: WelcomeStep[]
  index: number
  mode: WelcomeMode
  view: WelcomeView
  answers: WelcomeAnswers
}

export interface FlowDeps {
  accept: (version: number) => Promise<void>
  answer: (answers: WelcomeAnswers, done: boolean) => Promise<void>
}

/** Guarda o que o passo tem para guardar. Erro sobe: a pessoa fica no passo. */
export async function commitStep(input: FlowInput, deps: FlowDeps): Promise<void> {
  const { steps, index, mode, view, answers } = input
  const step = steps[index]
  const done = finishesHere(steps, index)
  if (step.kind === 'rules' && mode === 'entry') return deps.accept(view.rules_version)
  if (step.kind === 'question') {
    // Revendo, só grava no fim: trocar de ideia no meio não mexe nos cargos.
    if (mode === 'entry' || done) return deps.answer(answers, done)
    return
  }
  if (step.kind === 'message' && done) return deps.answer(answers, true)
}

export interface AdvanceDeps extends FlowDeps {
  fail: (message: string) => void
  saved: (message: string) => void
}

/**
 * Para onde a tela vai depois do botão: outro passo, o fim, ficar onde está (deu
 * erro) ou reler tudo (as boas-vindas mudaram enquanto a pessoa lia).
 */
export type Advance = { to: number } | 'end' | 'stay' | 'stale'

export async function advance(input: FlowInput, deps: AdvanceDeps): Promise<Advance> {
  try {
    await commitStep(input, deps)
  } catch (err) {
    deps.fail(welcomeErrorMessage(err, 'Não foi possível salvar. Tente de novo.'))
    return isStaleWelcome(err) ? 'stale' : 'stay'
  }
  if (input.index + 1 < input.steps.length) return { to: input.index + 1 }
  if (input.mode === 'review' && input.steps[input.index].kind === 'question') deps.saved('Respostas salvas.')
  return 'end'
}

export interface AdvanceMoves {
  goTo: (index: number) => void
  end: () => void
  /** As boas-vindas mudaram: relê e recomeça. */
  reread: () => void
}

/** Leva a tela para onde o passo mandou. */
export function applyAdvance(result: Advance, moves: AdvanceMoves): void {
  if (typeof result === 'object') return moves.goTo(result.to)
  if (result === 'stay') return
  moves.end()
  if (result === 'stale') moves.reread()
}

/** Dá para voltar? Regra aceita não volta à tela, e nos canais a pessoa já terminou. */
export function canGoBack(steps: WelcomeStep[], index: number, mode: WelcomeMode): boolean {
  if (index === 0 || steps[index]?.kind === 'channels') return false
  return mode === 'review' || steps[index - 1].kind !== 'rules'
}
