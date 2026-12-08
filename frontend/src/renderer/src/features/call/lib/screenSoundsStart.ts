import { onWsEvent } from '../../../shared/api/ws'
import { hasOwnChoice } from '../../appsounds/lib/choice'
import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../store/callStore'
import { playLiveStartSound, type LiveStartSoundDeps } from './liveStartSound'
import { profileSoundDeps } from './profileSoundStart'
import {
  createScreenSoundGate,
  type ScreenSound,
  type ScreenSoundEvent,
  type ScreenSoundView
} from './screenSounds'
import { playSound } from './sounds'

function viewOf(s: ReturnType<typeof useCallStore.getState>): ScreenSoundView {
  return {
    callId: s.callId,
    status: s.status,
    deafened: s.deafened,
    participantIds: s.participants.map((p) => p.id),
    sharers: s.screenSharers,
    watchers: s.screenWatchers
  }
}

const liveStartDeps: LiveStartSoundDeps = {
  ...profileSoundDeps,
  listenerChoseOwn: () => hasOwnChoice('liveStart', useAppSoundsStore.getState().settings),
  deafened: () => useCallStore.getState().deafened
}

/** O "Live começou" pode ser o som da live de quem abriu (ADR 0089); o resto, o de sempre. */
function playScreenSound(sound: ScreenSound, event: ScreenSoundEvent): void {
  if (sound === 'liveStart') void playLiveStartSound(event, liveStartDeps)
  else playSound(sound)
}

/**
 * Liga os sons de transmissão (live aberta, encerrada, alguém entrou nela) nos
 * eventos do WS da call. Chamado uma vez na entrada do app; devolve o "desligar".
 */
export function startScreenSounds(): () => void {
  const gate = createScreenSoundGate({ play: playScreenSound, now: Date.now })
  const offState = useCallStore.subscribe((next, prev) => {
    if (next.screenSharers === prev.screenSharers && next.screenWatchers === prev.screenWatchers) {
      return
    }
    gate.stateChanged(viewOf(prev), viewOf(next), useAuthStore.getState().user?.id)
    // O ouvinte do WS roda no mesmo turno; mudança fora disso não toca.
    queueMicrotask(gate.endOfTick)
  })
  const offEvents = onWsEvent((event) => gate.wsEventHandled(event))
  return () => {
    offState()
    offEvents()
  }
}
