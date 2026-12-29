import { useState } from 'react'
import { applyEditOutcome, type EditOutcome } from '../lib/userModeration'

export interface EditForm {
  reason: string
  error: string | null
  setReason: (reason: string) => void
  /** Mudou um campo: o erro de antes já não vale. */
  clearError: () => void
  submit: () => Promise<void>
}

/** O motivo, o erro e o envio de uma folha de moderação: confere antes de mandar e só fecha se deu certo. */
export function useEditForm(validate: (reason: string) => string | null, save: (reason: string) => Promise<EditOutcome>, onClose: () => void): EditForm {
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (): Promise<void> => {
    const problem = validate(reason)
    if (problem) return setError(problem)
    applyEditOutcome(await save(reason), setError, onClose)
  }

  return {
    reason,
    error,
    setReason: (next) => {
      setReason(next)
      setError(null)
    },
    clearError: () => setError(null),
    submit
  }
}
