import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useRiotStore } from '../../riot/store/riotStore'
import type { OpenInput, Palpite, PalpiteOption, PointsView } from '../api/palpites'
import { currentFor, lolAvailable } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'

export type NewPalpite = Omit<OpenInput, 'sharer_id'>

export interface PalpitePanelState {
  open: boolean
  palpite: Palpite | null
  points: PointsView | null
  myId: string | undefined
  busy: boolean
  error: string | null
  lolAvailable: boolean
  hide: () => void
  submit: (input: NewPalpite) => Promise<boolean>
  actions: {
    onStake: (option: PalpiteOption, points: number) => void
    onLock: () => void
    onResolve: (winner: PalpiteOption) => void
    onCancel: () => void
  }
}

const EMPTY: Palpite[] = []

/** O painel do palpite de uma live, ligado aos stores (palpites, call, conta, Riot). */
export function usePalpitePanel(sharerId: string): PalpitePanelState {
  const callId = useCallStore((s) => s.callId)
  const myId = useAuthStore((s) => s.user?.id)
  const list = usePalpitesStore((s) => (callId ? (s.byCall[callId] ?? EMPTY) : EMPTY))
  const panelFor = usePalpitesStore((s) => s.panelFor)
  const points = usePalpitesStore((s) => s.points)
  const busy = usePalpitesStore((s) => s.busy)
  const error = usePalpitesStore((s) => s.error)
  const riot = useRiotStore((s) => s.view)

  const palpite = currentFor(list, sharerId)
  const store = usePalpitesStore.getState
  const withPalpite = (run: (id: string) => void) => (): void => {
    if (palpite) run(palpite.id)
  }

  return {
    open: Boolean(callId) && panelFor === sharerId,
    palpite,
    points,
    myId,
    busy,
    error,
    lolAvailable: lolAvailable(riot, sharerId, myId),
    hide: () => store().hidePanel(),
    submit: (input) =>
      callId ? store().open(callId, { ...input, sharer_id: sharerId }) : Promise.resolve(false),
    actions: {
      onStake: (option, n) => palpite && void store().stake(palpite.id, option, n),
      onLock: withPalpite((id) => void store().lock(id)),
      onResolve: (winner) => palpite && void store().resolve(palpite.id, winner),
      onCancel: withPalpite((id) => void store().cancel(id))
    }
  }
}
