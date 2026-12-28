import { useCallback, useEffect, useRef, useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { fromLocalInput } from '../../events/lib/eventTime'
import {
  cancelAdminXpEvent,
  createAdminXpEvent,
  fetchAdminXpEvents,
  updateAdminXpEvent
} from '../api/xpEventsAdmin'
import {
  adminXpErrorMessage,
  cleanDraftTitle,
  eventSignature,
  type AdminXpEvent,
  type AdminXpOverview,
  type XpEventDraft
} from '../lib/xpEventsAdmin'
import { useXpEventStore } from '../store/xpEventStore'

export type LoadStatus = 'loading' | 'ok' | 'error'

function buildStartIso(draft: XpEventDraft): string | undefined {
  if (draft.mode === 'now') return undefined
  return fromLocalInput(draft.startsAt) ?? undefined
}

/** Estado e ações da aba Eventos de XP no painel do time. */
export function useXpEventsAdmin() {
  const [status, setStatus] = useState<LoadStatus>('loading')
  const [data, setData] = useState<AdminXpOverview | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const liveKey = useXpEventStore((s) => `${eventSignature(s.active)}|${eventSignature(s.next)}`)
  const prevLiveKey = useRef(liveKey)

  const load = useCallback(async (silent = false) => {
    if (!silent) setStatus('loading')
    try {
      setData(await fetchAdminXpEvents())
      setStatus('ok')
    } catch {
      if (!silent) setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (prevLiveKey.current === liveKey) return
    prevLiveKey.current = liveKey
    void load(true)
  }, [liveKey, load])

  const create = useCallback(
    async (draft: XpEventDraft): Promise<boolean> => {
      setSaving(true)
      setFormError(null)
      try {
        await createAdminXpEvent({
          kind: draft.kind,
          title: cleanDraftTitle(draft.title),
          percent: draft.percent,
          starts_at: buildStartIso(draft),
          minutes: draft.minutes
        })
        showToast.success(draft.mode === 'now' ? 'Evento disparado.' : 'Evento agendado.')
        await load(true)
        return true
      } catch (err) {
        setFormError(adminXpErrorMessage(err))
        return false
      } finally {
        setSaving(false)
      }
    },
    [load]
  )

  const update = useCallback(
    async (id: number, draft: XpEventDraft): Promise<boolean> => {
      const startsAt = fromLocalInput(draft.startsAt)
      if (!startsAt) {
        setFormError('Informe uma data e hora válidas.')
        return false
      }
      setSaving(true)
      setFormError(null)
      try {
        await updateAdminXpEvent(id, {
          kind: draft.kind,
          title: cleanDraftTitle(draft.title),
          percent: draft.percent,
          starts_at: startsAt,
          minutes: draft.minutes
        })
        showToast.success('Evento atualizado.')
        await load(true)
        return true
      } catch (err) {
        setFormError(adminXpErrorMessage(err))
        return false
      } finally {
        setSaving(false)
      }
    },
    [load]
  )

  const cancel = useCallback(
    async (ev: AdminXpEvent): Promise<boolean> => {
      setSaving(true)
      try {
        await cancelAdminXpEvent(ev.id)
        showToast.success('Evento cancelado.')
        await load(true)
        return true
      } catch (err) {
        showToast.error(adminXpErrorMessage(err))
        return false
      } finally {
        setSaving(false)
      }
    },
    [load]
  )

  return {
    status,
    data,
    saving,
    formError,
    clearFormError: () => setFormError(null),
    reload: () => void load(),
    create,
    update,
    cancel
  }
}
