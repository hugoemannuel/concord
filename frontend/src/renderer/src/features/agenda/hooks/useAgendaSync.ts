import { useEffect, useRef } from 'react'
import { useNavigate, type NavigateFunction } from 'react-router-dom'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { ping } from '../../chat/store/wsEvents/alerts'
import type { AppNotification } from '../../notifications/lib/notifications'
import { alertsToShow } from '../lib/alerts'
import { useLiveStatus } from './useLiveStatus'
import { useAgendaStore } from '../store/agendaStore'

const TOAST_MS = 15_000
const TOAST_TEXT_MAX = 120

/** Aviso do sistema, som e o aviso dentro do app, com o botão que leva à mensagem. */
function show(notification: AppNotification, navigate: NavigateFunction): void {
  ping(notification)
  const text = `${notification.title}: ${notification.body}`
  useToastStore
    .getState()
    .addToast(text.length > TOAST_TEXT_MAX ? `${text.slice(0, TOAST_TEXT_MAX - 1)}…` : text, 'info', TOAST_MS, {
      label: 'Ver',
      run: () => void navigate(notification.route)
    })
}

/**
 * Mantém a agenda em dia (ao entrar, a cada reconexão e quando o servidor avisa)
 * e mostra o que chegou na hora. Em Não perturbe segura; ao sair dele, aparece.
 */
export function useAgendaSync(): void {
  const navigate = useNavigate()
  const userId = useAuthStore((s) => s.user?.id)
  const status = useLiveStatus()
  const connected = useConnectionStore((s) => s.ws.phase === 'open')
  const scheduled = useAgendaStore((s) => s.scheduled)
  const reminders = useAgendaStore((s) => s.reminders)
  const shown = useRef(new Set<string>())

  useEffect(() => {
    if (!userId) return
    const off = onWsEvent((e) => useAgendaStore.getState().handleWsEvent(e))
    const seen = shown.current
    return () => {
      off()
      seen.clear()
      useAgendaStore.getState().reset()
    }
  }, [userId])

  useEffect(() => {
    if (userId && connected) void useAgendaStore.getState().load()
  }, [userId, connected])

  useEffect(() => {
    const { alerts, keys } = alertsToShow({ scheduled, reminders }, status, shown.current)
    keys.forEach((k) => shown.current.add(k))
    alerts.forEach((a) => show(a.notification, navigate))
  }, [scheduled, reminders, status, navigate])
}
