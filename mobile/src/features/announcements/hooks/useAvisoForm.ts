import { useRef, useState } from 'react'
import type { UploadFile } from '../../../shared/api/upload'
import { showToast } from '../../../shared/store/toastStore'
import { sendAviso } from '../api/avisosAdmin'
import { avisoInput, type AvisoDraft } from '../lib/avisoDraft'

interface AvisoFormState {
  draft: AvisoDraft
  onChange: (patch: Partial<AvisoDraft>) => void
  image: UploadFile | null
  onImage: (image: UploadFile | null) => void
  sending: boolean
  /** Enviou: o formulário volta ao começo e o recado aparece; falhou: fica como estava. Diz se enviou. */
  send: (done: string) => Promise<boolean>
}

/** O rascunho, a imagem e o envio de um aviso; um envio por vez, mesmo com dois toques seguidos. */
export function useAvisoForm(initial: AvisoDraft): AvisoFormState {
  const [draft, setDraft] = useState(initial)
  const [image, setImage] = useState<UploadFile | null>(null)
  const [sending, setSending] = useState(false)
  const running = useRef(false)

  const send = async (done: string): Promise<boolean> => {
    if (running.current) return false
    running.current = true
    setSending(true)
    const sent = await sendAviso(avisoInput(draft), image).then(
      () => true,
      () => false
    )
    running.current = false
    setSending(false)
    if (!sent) {
      showToast('Não foi possível enviar o aviso.', 'error')
      return false
    }
    setDraft(initial)
    setImage(null)
    showToast(done)
    return true
  }

  return { draft, onChange: (patch) => setDraft((d) => ({ ...d, ...patch })), image, onImage: setImage, sending, send }
}
