import { useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { copyChatImage, openChatFile, saveChatFile, shareChatFile, type ChatFile } from '../lib/chatFiles'

export type FileAction = 'open' | 'save' | 'share' | 'copy'

/** Faz a ação e devolve o aviso a mostrar (nenhum quando a própria tela do sistema já é a resposta). */
const RUN: Record<FileAction, (file: ChatFile) => Promise<string | null>> = {
  open: async (file) => ((await openChatFile(file)) ? null : 'Nenhum app do seu aparelho abre este arquivo.'),
  save: async (file) => ((await saveChatFile(file)) ? 'Salvo no aparelho.' : null),
  share: async (file) => shareChatFile(file).then(() => null),
  copy: async (file) => copyChatImage(file).then(() => 'Imagem copiada.')
}

const FAILED: Record<FileAction, string> = {
  open: 'Não deu para abrir o arquivo.',
  save: 'Não deu para salvar o arquivo.',
  share: 'Não deu para compartilhar o arquivo.',
  copy: 'Não deu para copiar a imagem.'
}

/** Abrir, salvar, compartilhar e copiar um arquivo da conversa, uma ação por vez. `busy`: a que está rodando. */
export function useFileActions(file: ChatFile) {
  const [busy, setBusy] = useState<FileAction | null>(null)
  const running = useRef(false)
  const run = async (action: FileAction): Promise<void> => {
    if (running.current) return
    running.current = true
    setBusy(action)
    try {
      const notice = await RUN[action](file)
      if (notice) showToast(notice)
    } catch {
      showToast(FAILED[action], 'error')
    } finally {
      running.current = false
      setBusy(null)
    }
  }
  return { busy, run: (action: FileAction) => void run(action) }
}
