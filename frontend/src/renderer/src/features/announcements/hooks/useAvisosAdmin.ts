import { useCallback, useEffect, useState } from 'react'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import { pickImageFiles } from '../../proposals/lib/proposals'
import { endAviso, fetchAvisoHistory, sendAviso, type Aviso } from '../api/avisos'
import { destinationTarget, draftProblem, EMPTY_DRAFT, type AvisoDraft } from '../lib/avisos'

interface AvisosAdmin {
  draft: AvisoDraft
  change(patch: Partial<AvisoDraft>): void
  image: File | null
  pickImage(file: File | null): void
  problem: string | null
  sending: boolean
  /** true = enviou (o formulário volta vazio). */
  send(): Promise<boolean>
  /** null enquanto carrega. */
  history: Aviso[] | null
  end(aviso: Aviso): Promise<void>
}

/** O formulário e o histórico da tela de avisos do time tech. */
export function useAvisosAdmin(): AvisosAdmin {
  const [draft, setDraft] = useState<AvisoDraft>(EMPTY_DRAFT)
  const [image, setImage] = useState<File | null>(null)
  const [sending, setSending] = useState(false)
  const [history, setHistory] = useState<Aviso[] | null>(null)

  const refresh = useCallback(async () => {
    try {
      setHistory(await fetchAvisoHistory())
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível carregar os avisos.'))
    }
  }, [])
  useEffect(() => void refresh(), [refresh])

  const pickImage = (file: File | null): void => {
    const { errors } = pickImageFiles(0, file ? [file] : [])
    if (errors.length > 0) showToast.error(errors[0])
    else setImage(file)
  }

  const send = async (): Promise<boolean> => {
    setSending(true)
    try {
      const button_target = destinationTarget(draft)
      await sendAviso(
        { title: draft.title, text: draft.text, days: draft.days, button_target, button_label: button_target && draft.buttonLabel },
        image
      )
      setDraft(EMPTY_DRAFT)
      setImage(null)
      showToast.success('Aviso enviado.')
      void refresh()
      return true
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível enviar o aviso.'))
      return false
    } finally {
      setSending(false)
    }
  }

  const end = async (aviso: Aviso): Promise<void> => {
    try {
      await endAviso(aviso.id)
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível encerrar o aviso.'))
    }
    await refresh()
  }

  return {
    draft,
    change: (patch) => setDraft((d) => ({ ...d, ...patch })),
    image,
    pickImage,
    problem: draftProblem(draft),
    sending,
    send,
    history,
    end
  }
}
