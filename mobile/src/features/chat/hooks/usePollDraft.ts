import { useState } from 'react'
import type { CreatePollInput } from '../api/messages'
import { POLL_MAX_ANSWERS, POLL_MIN_ANSWERS, pollDraftError, pollDraftToInput, type PollDraft, type PollDraftAnswer } from '../lib/polls'
import { sendNotice, sendOutcomeOf } from '../lib/sendOutcome'

const emptyAnswer = (): PollDraftAnswer => ({ text: '', emoji: '', image_url: '' })

/** O mesmo rascunho inicial do desktop: duas respostas, 24 horas, uma resposta só. */
export const initialPollDraft = (): PollDraft => ({ question: '', answers: [emptyAnswer(), emptyAnswer()], duration_hours: 24, allow_multiselect: false })

const POLL_FAILED = 'Falha ao criar a enquete.'

/** Erro ao publicar: o aviso do modo lento, senão a falha genérica do desktop. */
export function pollSubmitError(err: unknown): string {
  const outcome = sendOutcomeOf(err)
  return typeof outcome === 'object' ? (sendNotice(outcome) ?? POLL_FAILED) : POLL_FAILED
}

/** Estado da folha de criar enquete: pergunta, respostas, duração, várias respostas e o envio. */
export function usePollDraft(create: (input: CreatePollInput) => Promise<void>, done: () => void) {
  const [draft, setDraft] = useState<PollDraft>(initialPollDraft)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const error = pollDraftError(draft)

  const setAnswer = (index: number, change: Partial<PollDraftAnswer>): void =>
    setDraft((d) => ({ ...d, answers: d.answers.map((a, i) => (i === index ? { ...a, ...change } : a)) }))

  const publish = async (): Promise<void> => {
    if (error || saving) return
    setSaving(true)
    setFailure(null)
    try {
      await create(pollDraftToInput(draft))
      done()
    } catch (err) {
      setFailure(pollSubmitError(err))
    } finally {
      setSaving(false)
    }
  }

  return {
    draft,
    saving,
    error,
    failure,
    setQuestion: (question: string) => setDraft((d) => ({ ...d, question })),
    setAnswer,
    addAnswer: () => setDraft((d) => (d.answers.length < POLL_MAX_ANSWERS ? { ...d, answers: [...d.answers, emptyAnswer()] } : d)),
    removeAnswer: (index: number) => setDraft((d) => (d.answers.length > POLL_MIN_ANSWERS ? { ...d, answers: d.answers.filter((_, i) => i !== index) } : d)),
    setDuration: (duration_hours: number) => setDraft((d) => ({ ...d, duration_hours })),
    setMultiselect: (allow_multiselect: boolean) => setDraft((d) => ({ ...d, allow_multiselect })),
    publish
  }
}
