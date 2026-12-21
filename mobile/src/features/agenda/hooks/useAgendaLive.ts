import { useEffect, useRef } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import { presentInApp } from '../../notifications/lib/expoPush'
import { alertsToShow, type AgendaAlert } from '../lib/agendaAlerts'
import { useLiveStatus } from './useLiveStatus'
import { useAgendaStore } from '../store/agendaStore'

/** O que esperava ao abrir: falha de envio não é chamada de lembrete. */
export function waitingText(alerts: AgendaAlert[]): string {
  const count = alerts.length
  const failures = alerts.filter((a) => a.notification.data.type === 'scheduled_failed').length
  if (failures === count) return count === 1 ? 'Sua mensagem agendada não foi enviada.' : `${count} mensagens não foram enviadas.`
  if (failures > 0) return `Você tem ${count} avisos para ver.`
  return count === 1 ? 'Você tem 1 lembrete para ver.' : `Você tem ${count} lembretes para ver.`
}

/**
 * O que já estava esperando quando o app abriu vira um aviso só: o push de cada um já pode ter chegado com o app
 * fechado. O que chega com o app aberto (ou ao sair do Não perturbe) vira notificação.
 */
function announce(alerts: AgendaAlert[], opening: boolean): void {
  if (alerts.length === 0) return
  if (opening) return showToast(waitingText(alerts))
  alerts.forEach((a) => void presentInApp(a.notification).catch(() => {}))
}

/** Lembretes e mensagens agendadas em dia: ao entrar, ao reconectar e quando o servidor avisa. */
export function useAgendaLive(): void {
  const userId = useAuthStore((s) => s.user?.id)
  const status = useLiveStatus()
  const reminders = useAgendaStore((s) => s.reminders)
  const scheduled = useAgendaStore((s) => s.scheduled)
  const loaded = useAgendaStore((s) => s.loaded)
  const shown = useRef(new Set<string>())
  const opened = useRef(false)

  useEffect(() => {
    if (!userId) return
    const seen = shown.current
    const load = () => void useAgendaStore.getState().load()
    load()
    const offReconnect = onRealtimeReconnect(load)
    const offEvents = onWsEvent((event) => useAgendaStore.getState().handleWsEvent(event))
    return () => {
      offReconnect()
      offEvents()
      seen.clear()
      opened.current = false
      useAgendaStore.getState().reset()
    }
  }, [userId])

  useEffect(() => {
    if (!loaded || status === 'dnd') return
    const alerts = alertsToShow({ reminders, scheduled }, status, shown.current)
    alerts.forEach((a) => shown.current.add(a.key))
    announce(alerts, !opened.current)
    opened.current = true
  }, [loaded, reminders, scheduled, status])
}
