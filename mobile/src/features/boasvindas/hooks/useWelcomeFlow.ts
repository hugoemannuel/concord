// Cópia do desktop (frontend/src/renderer/src/features/boasvindas/hooks/useWelcomeFlow.ts), com o aviso do celular.
import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { acceptRules, sendAnswers, type WelcomeAnswers, type WelcomeQuestion, type WelcomeView } from '../api/boasVindas'
import { advance, canGoBack } from '../lib/flow'
import { finishesHere, startIndex, stepButton, stepsFor, toggleAnswer, type StepButton, type WelcomeMode, type WelcomeStep } from '../lib/steps'
import { useBoasVindasStore } from '../store/boasVindasStore'

export interface WelcomeFlow {
  step: WelcomeStep | undefined
  index: number
  total: number
  answers: WelcomeAnswers
  agreed: boolean
  setAgreed: (agreed: boolean) => void
  answer: (question: WelcomeQuestion, optionId: string) => void
  button: StepButton
  busy: boolean
  next: () => Promise<void>
  back: (() => void) | undefined
}

/**
 * O passo a passo de uma pessoa. Os passos são os do momento em que a tela abriu:
 * avançar muda o que falta no servidor, não o que está na tela.
 */
export function useWelcomeFlow(serverId: string, view: WelcomeView, mode: WelcomeMode, onEnd: () => void): WelcomeFlow {
  const [steps] = useState(() => stepsFor(view, mode))
  const [answers, setAnswers] = useState<WelcomeAnswers>(view.answers)
  const [index, setIndex] = useState(() => startIndex(steps, view.answers, mode))
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const step = steps[index]

  const deps = {
    accept: async (version: number) => useBoasVindasStore.getState().put(serverId, await acceptRules(serverId, version)),
    answer: async (a: WelcomeAnswers, done: boolean) =>
      useBoasVindasStore.getState().put(serverId, await sendAnswers(serverId, a, done)),
    fail: (message: string) => showToast(message, 'error'),
    saved: (message: string) => showToast(message)
  }

  const next = async (): Promise<void> => {
    setBusy(true)
    const result = await advance({ steps, index, mode, view, answers }, deps)
    setBusy(false)
    if (typeof result === 'object') return setIndex(result.to)
    if (result === 'stay') return
    onEnd()
    if (result === 'stale') void useBoasVindasStore.getState().configChanged(serverId).catch(() => {})
  }

  return {
    step,
    index,
    total: steps.length,
    answers,
    agreed,
    setAgreed,
    answer: (question, optionId) => setAnswers((a) => toggleAnswer(a, question, optionId)),
    button: step ? stepButton({ step, mode, last: finishesHere(steps, index), answers, agreed }) : { label: '', disabled: true },
    busy,
    next,
    back: canGoBack(steps, index, mode) ? () => setIndex(index - 1) : undefined
  }
}
