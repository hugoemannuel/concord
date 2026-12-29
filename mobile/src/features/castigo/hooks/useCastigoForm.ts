import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { applyCastigo, startCastigoVote, type CastigoInput } from '../api/castigos'
import { canApplyDirect, hasAnyPower, type CastigoDuration, type CastigoEffects, type EffectKey } from '../lib/castigo'
import { CASTIGO_COPY, castigoErrorMessage } from '../lib/castigoCopy'
import { useCastigoStore } from '../store/castigoStore'
import type { CastigoTarget } from './useCastigoTarget'

// Adaptado do desktop (frontend/src/renderer/src/features/castigo/hooks/useCastigoForm.ts). Mudou lá, mude aqui.

/** O formulário do castigo: o que tirar, por quanto tempo e as duas saídas (castigar agora ou abrir votação). */
export function useCastigoForm(target: CastigoTarget, onDone: () => void) {
  const [effects, setEffects] = useState<CastigoEffects>({ speak: true, connect: false, listen: false })
  const [duration, setDuration] = useState<CastigoDuration>(300)
  const [busy, setBusy] = useState(false)
  const input = (): CastigoInput => ({ user_id: target.userId, effects, duration })
  const run = async (action: () => Promise<unknown>, ok: string, fallback: string): Promise<void> => {
    setBusy(true)
    try {
      await action()
      showToast(ok)
      onDone()
    } catch (err) {
      showToast(castigoErrorMessage(err, fallback), 'error')
    } finally {
      setBusy(false)
    }
  }
  const callId = target.callId
  return {
    effects,
    toggle: (key: EffectKey) => setEffects((e) => ({ ...e, [key]: !e[key] })),
    duration,
    setDuration,
    busy,
    showDirect: hasAnyPower(target),
    canDirect: canApplyDirect(effects, target),
    canVote: Boolean(callId && target.canStartVote),
    applyNow: () => run(async () => useCastigoStore.getState().upsert(await applyCastigo(target.serverId, input())), CASTIGO_COPY.applied(target.name), CASTIGO_COPY.failed),
    startVote: () => (callId ? run(async () => useCastigoStore.getState().setVote(await startCastigoVote(callId, input())), CASTIGO_COPY.voteStarted, CASTIGO_COPY.voteFailedToStart) : Promise.resolve())
  }
}
