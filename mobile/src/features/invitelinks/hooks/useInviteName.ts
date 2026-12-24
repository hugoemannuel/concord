// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/hooks/useInviteName.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import { useNow } from '../../../shared/hooks/useNow'
import { getInviteName, type InviteName, type InviteNameCheck } from '../api/inviteLinks'
import { askName, removeName, saveName } from '../lib/inviteActions'
import { isInviteName, nameStatus, toInviteName, type NameStatus } from '../lib/inviteName'

/** Espera a pessoa parar de digitar antes de perguntar ao servidor. */
const CHECK_DELAY_MS = 400

/** O link próprio do servidor; null enquanto carrega (ou se não deu). */
export function useSavedInviteName(serverId: string): {
  saved: InviteName | null
  failed: boolean
  setSaved: (name: InviteName) => void
  reload: () => void
} {
  const [state, setState] = useState<{ serverId: string; saved: InviteName | null; failed: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let cancelled = false
    const put = (saved: InviteName | null): void => {
      if (!cancelled) setState({ serverId, saved, failed: !saved })
    }
    getInviteName(serverId).then(put, () => put(null))
    return () => {
      cancelled = true
    }
  }, [serverId, attempt])
  const mine = state?.serverId === serverId ? state : null
  return {
    saved: mine?.saved ?? null,
    failed: mine?.failed ?? false,
    setSaved: (saved) => setState({ serverId, saved, failed: false }),
    reload: () => {
      setState(null)
      setAttempt((n) => n + 1)
    }
  }
}

/** A última resposta do servidor sobre o nome digitado (null = perguntando). `round` novo pergunta outra vez. */
function useNameCheck(serverId: string, name: string, ask: boolean, round: number): InviteNameCheck | 'failed' | null {
  const [answer, setAnswer] = useState<{ key: string; check: InviteNameCheck | 'failed' } | null>(null)
  const key = `${round}:${name}`
  useEffect(() => {
    if (!ask) return
    let cancelled = false
    const timer = setTimeout(() => {
      void askName(serverId, name).then((check) => {
        if (!cancelled) setAnswer({ key, check })
      })
    }, CHECK_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [serverId, name, ask, key])
  return ask && answer?.key === key ? answer.check : null
}

export interface InviteNameForm {
  draft: string
  /** O nome como seria salvo (sem o hífen que sobra enquanto se digita). */
  name: string
  type: (text: string) => void
  status: NameStatus
  busy: boolean
  save: () => Promise<void>
  remove: () => Promise<void>
}

/** O formulário do link próprio: digita, confere, salva e tira. */
export function useInviteNameForm(serverId: string, saved: InviteName, onSaved: (name: InviteName) => void): InviteNameForm {
  const [draft, setDraft] = useState(saved.name)
  const [busy, setBusy] = useState(false)
  // Salvar falhou (outro servidor pegou o nome agora): a resposta de antes não vale mais.
  const [failures, setFailures] = useState(0)
  const now = useNow()
  const name = draft.replace(/-$/, '')
  const check = useNameCheck(serverId, name, isInviteName(name) && name !== saved.name, failures)

  const run = async (action: () => Promise<InviteName | null>): Promise<void> => {
    setBusy(true)
    const next = await action()
    setBusy(false)
    if (!next) {
      setFailures((n) => n + 1)
      return
    }
    onSaved(next)
    setDraft(next.name)
  }
  return {
    draft,
    name,
    type: (text) => setDraft(toInviteName(text)),
    status: nameStatus(name, saved, check, now),
    busy,
    save: () => run(() => saveName(serverId, name)),
    remove: () => run(() => removeName(serverId))
  }
}
