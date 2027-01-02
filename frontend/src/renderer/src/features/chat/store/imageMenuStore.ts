import { create } from 'zustand'

// Botão direito numa imagem de chat: menu com "Copiar imagem" e "Baixar imagem".

export interface ImageMenuTarget {
  attachmentId: string
  contentType: string
  filename: string
  x: number
  y: number
}

interface ImageMenuState {
  target: ImageMenuTarget | null
  open: (target: ImageMenuTarget) => void
  close: () => void
}

export const useImageMenuStore = create<ImageMenuState>()((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null })
}))

/**
 * onContextMenu de uma imagem de chat. Sempre cancela o menu do navegador e não
 * deixa o clique subir para a linha (que abriria o menu do autor).
 */
export function imageMenuHandler(
  attachmentId: string,
  contentType: string,
  filename: string
): (e: React.MouseEvent) => void {
  return (e) => {
    e.preventDefault()
    e.stopPropagation()
    useImageMenuStore
      .getState()
      .open({ attachmentId, contentType, filename, x: e.clientX, y: e.clientY })
  }
}
