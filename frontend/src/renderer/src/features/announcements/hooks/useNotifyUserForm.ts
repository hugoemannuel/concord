import { useState } from 'react'
import { errorMessage } from '../../../shared/lib/errorMessage'
import { showToast } from '../../../shared/store/toastStore'
import { pickImageFiles } from '../../proposals/lib/proposals'
import { sendAviso } from '../api/avisos'
import { avisoInputFromDraft, draftProblem, EMPTY_DRAFT, type AvisoDraft } from '../lib/avisos'
import type { NotifyUserTarget } from '../store/notifyUserModalStore'

interface NotifyUserForm {
  draft: AvisoDraft
  change(patch: Partial<AvisoDraft>): void
  image: File | null
  pickImage(file: File | null): void
  problem: string | null
  sending: boolean
  submit(): Promise<void>
}

function initialDraft(target: NotifyUserTarget): AvisoDraft {
  return {
    ...EMPTY_DRAFT,
    target: {
      type: 'usuario',
      id: target.userId,
      label: target.username ? `@${target.username}` : target.name
    }
  }
}

/** Estado e envio do modal "Notificar" para um usuário específico. */
export function useNotifyUserForm(target: NotifyUserTarget, onSent: () => void): NotifyUserForm {
  const [draft, setDraft] = useState<AvisoDraft>(() => initialDraft(target))
  const [image, setImage] = useState<File | null>(null)
  const [sending, setSending] = useState(false)

  const pickImage = (file: File | null): void => {
    const { errors } = pickImageFiles(0, file ? [file] : [])
    if (errors.length > 0) showToast.error(errors[0])
    else setImage(file)
  }

  const submit = async (): Promise<void> => {
    setSending(true)
    try {
      await sendAviso(avisoInputFromDraft(draft), image)
      showToast.success(`Aviso enviado para ${target.name}.`)
      onSent()
    } catch (err) {
      showToast.error(errorMessage(err, 'Não foi possível enviar o aviso.'))
    } finally {
      setSending(false)
    }
  }

  return {
    draft,
    change: (patch) => setDraft((d) => ({ ...d, ...patch })),
    image,
    pickImage,
    problem: draftProblem(draft),
    sending,
    submit
  }
}
