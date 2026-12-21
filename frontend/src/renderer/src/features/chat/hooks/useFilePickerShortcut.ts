import { useEffect, useRef } from 'react'
import { useUIStore } from '../../../shared/store/uiStore'
import { useChatStore } from '../store/chatStore'

/** Com dois chats na tela (tópico ao lado do canal), só o que está em uso responde. */
const answers = (canAttach: boolean, room: string): boolean =>
  canAttach && useChatStore.getState().activeRoom === room

/** Ctrl+Shift+U (atalho global) abre o seletor de arquivos deste chat. */
export function useFilePickerShortcut(
  fileInputRef: React.RefObject<HTMLInputElement | null>,
  canAttach: boolean,
  room: string
): void {
  const filePickerRequest = useUIStore((s) => s.filePickerRequest)
  const seenFilePickerRequest = useRef(filePickerRequest)
  useEffect(() => {
    if (filePickerRequest === seenFilePickerRequest.current) return
    seenFilePickerRequest.current = filePickerRequest
    if (answers(canAttach, room)) fileInputRef.current?.click()
  }, [filePickerRequest, canAttach, fileInputRef, room])
}
