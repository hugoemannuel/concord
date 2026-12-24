import { router } from 'expo-router'
import { onWsEvent } from '../../../shared/api/ws'
import { showToastAction } from '../../../shared/store/toastStore'
import { useSalinhasStore } from '../store/salinhasStore'

interface NoticePayload {
  match_id?: string
  text?: string
}

/** salinhas:notice: alguém entrou no time, o desafio foi aceito, falta pouco para começar. */
function showNotice(payload: NoticePayload | undefined): void {
  if (!payload?.text) return
  const id = payload.match_id
  showToastAction(payload.text, id ? { label: 'Ver partida', run: () => router.push({ pathname: '/salinhas/[id]', params: { id } }) } : undefined)
}

/**
 * salinhas:changed: uma partida mudou; só o que já está carregado se atualiza.
 * salinhas:notice: o aviso na tela para quem joga ou lidera o time.
 */
export function startSalinhasEvents(): () => void {
  return onWsEvent((event) => {
    if (event.type === 'salinhas:notice') return showNotice(event.payload as NoticePayload | undefined)
    if (event.type !== 'salinhas:changed') return
    const id = (event.payload as { id?: string } | undefined)?.id
    if (id) useSalinhasStore.getState().changed(id)
  })
}
