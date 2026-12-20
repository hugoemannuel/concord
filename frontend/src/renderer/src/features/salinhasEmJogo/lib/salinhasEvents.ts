import router from '../../../app/router'
import { onWsEvent } from '../../../shared/api/ws'
import { useToastStore } from '../../../shared/store/toastStore'
import { useSalinhasStore } from '../store/salinhasStore'
import { matchPath } from './matches'

/** Quanto o aviso fica na tela: dá tempo de ler e clicar em "Ver partida". */
const NOTICE_MS = 8000

interface NoticePayload {
  match_id?: string
  text?: string
}

/** salinhas:notice: alguém entrou no time, o desafio foi aceito, falta pouco para começar. */
function showNotice(payload: NoticePayload | undefined): void {
  if (!payload?.text) return
  const id = payload.match_id
  const action = id ? { label: 'Ver partida', run: () => void router.navigate(matchPath(id)) } : undefined
  useToastStore.getState().addToast(payload.text, 'info', NOTICE_MS, action)
}

/**
 * salinhas:changed: uma partida mudou; só as telas já abertas se atualizam.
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
