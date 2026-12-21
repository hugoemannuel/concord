// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/lib/steps.ts): mantenha os dois iguais.
import type { WelcomeAnswers, WelcomeQuestion, WelcomeView } from '../api/boasVindas'

// Os passos da apresentação, na ordem: mensagem, regras, perguntas e canais.

export type WelcomeStep =
  | { kind: 'message' }
  | { kind: 'rules' }
  | { kind: 'question'; question: WelcomeQuestion }
  | { kind: 'channels' }

/** entry: quem está entrando; review: quem já terminou e quer rever as respostas. */
export type WelcomeMode = 'entry' | 'review'

type StepSource = Pick<WelcomeView, 'message' | 'rules' | 'questions' | 'channel_ids'>

const questionSteps = (view: StepSource): WelcomeStep[] => view.questions.map((question) => ({ kind: 'question', question }))

/** Todos os passos que existem no que o dono montou (é o que a prévia mostra). */
export function allSteps(view: StepSource): WelcomeStep[] {
  return [
    ...(view.message ? [{ kind: 'message' } as const] : []),
    ...(view.rules.length ? [{ kind: 'rules' } as const] : []),
    ...questionSteps(view),
    ...(view.channel_ids.length ? [{ kind: 'channels' } as const] : [])
  ]
}

/** Os passos que faltam para esta pessoa. */
export function stepsFor(view: WelcomeView, mode: WelcomeMode): WelcomeStep[] {
  const steps = allSteps(view)
  if (mode === 'review') return steps.filter((s) => s.kind === 'rules' || s.kind === 'question')
  // Já tinha terminado: o dono só pediu para aceitar as regras de novo.
  if (view.completed) return steps.filter((s) => s.kind === 'rules')
  // As regras já foram aceitas da outra vez: a mensagem, que vem antes, também já foi lida.
  const rulesDone = view.rules.length > 0 && !view.rules_pending
  return rulesDone ? steps.filter((s) => s.kind === 'question' || s.kind === 'channels') : steps
}

/**
 * Onde continuar: a pergunta seguinte à última respondida; sem respostas, do começo.
 * Com regras por aceitar também: o dono pode ter pedido novo aceite no meio das perguntas.
 */
export function startIndex(steps: WelcomeStep[], answers: WelcomeAnswers, mode: WelcomeMode): number {
  if (mode === 'review' || steps.some((s) => s.kind === 'rules')) return 0
  const answered = steps.map((s) => s.kind === 'question' && (answers[s.question.id]?.length ?? 0) > 0)
  const next = answered.lastIndexOf(true) + 1
  return steps[next]?.kind === 'question' ? next : Math.max(0, next - 1)
}

/** Não sobra regra nem pergunta depois deste passo: é aqui que a pessoa termina. */
export function finishesHere(steps: WelcomeStep[], index: number): boolean {
  return !steps.slice(index + 1).some((s) => s.kind === 'rules' || s.kind === 'question')
}

/** Marca ou desmarca uma resposta; na escolha única, troca. */
export function toggleAnswer(answers: WelcomeAnswers, question: WelcomeQuestion, optionId: string): WelcomeAnswers {
  const chosen = answers[question.id] ?? []
  const without = chosen.filter((id) => id !== optionId)
  if (without.length < chosen.length) return { ...answers, [question.id]: without }
  return { ...answers, [question.id]: question.multiple ? [...chosen, optionId] : [optionId] }
}

/** Há o que rever depois: regras para reler ou respostas para trocar. */
export function canReview(view: WelcomeView | undefined): boolean {
  return !!view?.enabled && (view.rules.length > 0 || view.questions.length > 0)
}

export interface StepButton {
  label: string
  disabled: boolean
}

interface ButtonInput {
  step: WelcomeStep
  mode: WelcomeMode
  last: boolean
  answers: WelcomeAnswers
  /** Marcou "Li e aceito as regras". */
  agreed: boolean
}

function questionButton(question: WelcomeQuestion, { answers, mode, last }: ButtonInput): StepButton {
  const empty = !answers[question.id]?.length
  if (mode === 'review') return { label: last ? 'Salvar respostas' : 'Próxima', disabled: empty && question.required }
  if (empty && !question.required) return { label: 'Pular', disabled: false }
  return { label: last ? 'Concluir' : 'Próxima', disabled: empty }
}

/** O botão principal de cada passo. */
export function stepButton(input: ButtonInput): StepButton {
  const { step, mode, last, agreed } = input
  if (step.kind === 'question') return questionButton(step.question, input)
  if (step.kind === 'channels') return { label: 'Começar', disabled: false }
  if (step.kind === 'rules' && mode === 'entry') return { label: 'Aceitar as regras', disabled: !agreed }
  return { label: mode === 'review' && last ? 'Fechar' : 'Continuar', disabled: false }
}
