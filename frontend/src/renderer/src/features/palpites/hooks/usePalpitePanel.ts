import { useAuthStore } from '../../auth/store/authStore'
import type { CallUserInfo } from '../../call/lib/callTypes'
import { useCallStore } from '../../call/store/callStore'
import type {
  AutoMode,
  OpenInput,
  Palpite,
  PalpiteExcess,
  PalpiteOption,
  PointsView
} from '../api/palpites'
import { autoModes, currentFor } from '../lib/palpites'
import { usePalpitesStore } from '../store/palpitesStore'

export type NewPalpite = Omit<OpenInput, 'sharer_id'>

export interface PalpitePanelState {
  open: boolean
  palpite: Palpite | null
  points: PointsView | null
  myId: string | undefined
  busy: boolean
  error: string | null
  /** Os modos automáticos que a live tem (ver autoModes). */
  autoModes: AutoMode[]
  /** Modero a call: posso cancelar qualquer palpite dela. */
  canModerate: boolean
  /** Nome de quem está na call ("Alguém" se não está mais). */
  nameOf: (id: string) => string
  hide: () => void
  submit: (input: NewPalpite) => Promise<boolean>
  actions: {
    onStake: (option: PalpiteOption, points: number) => void
    onExcess: (excess: PalpiteExcess) => void
    onAcceptCancel: () => void
    onRefuseCancel: () => void
    onLock: () => void
    onResolve: (winner: PalpiteOption) => void
    onCancel: () => void
  }
}

const EMPTY: Palpite[] = []
const NOBODY: CallUserInfo[] = []

/** O painel do palpite de uma live, ligado aos stores (palpites, call, conta). */
export function usePalpitePanel(sharerId: string): PalpitePanelState {
  const callId = useCallStore((s) => s.callId)
  const myId = useAuthStore((s) => s.user?.id)
  const list = usePalpitesStore((s) => (callId ? (s.byCall[callId] ?? EMPTY) : EMPTY))
  const panelFor = usePalpitesStore((s) => s.panelFor)
  const enabled = usePalpitesStore((s) => s.enabled)
  const points = usePalpitesStore((s) => s.points)
  const busy = usePalpitesStore((s) => s.busy)
  const error = usePalpitesStore((s) => s.error)
  const meta = usePalpitesStore((s) => (callId ? s.metaByCall[callId] : undefined))
  const people = useCallStore((s) => s.participants ?? NOBODY)

  const palpite = currentFor(list, sharerId)
  const store = usePalpitesStore.getState
  const withPalpite = (run: (id: string) => void) => (): void => {
    if (palpite) run(palpite.id)
  }

  return {
    open: enabled && Boolean(callId) && panelFor === sharerId,
    palpite,
    points,
    myId,
    busy,
    error,
    autoModes: autoModes(meta, sharerId),
    canModerate: Boolean(meta?.can_moderate),
    nameOf: (id) => people.find((u) => u.id === id)?.display_name || 'Alguém',
    hide: () => store().hidePanel(),
    submit: (input) =>
      callId ? store().open(callId, { ...input, sharer_id: sharerId }) : Promise.resolve(false),
    actions: {
      onStake: (option, n) => palpite && void store().stake(palpite.id, option, n),
      onExcess: (excess) => palpite && void store().setExcess(palpite.id, excess),
      onLock: withPalpite((id) => void store().lock(id)),
      onResolve: (winner) => palpite && void store().resolve(palpite.id, winner),
      onCancel: withPalpite((id) => void store().cancel(id)),
      onAcceptCancel: withPalpite((id) => void store().acceptCancel(id)),
      onRefuseCancel: withPalpite((id) => void store().refuseCancel(id))
    }
  }
}
