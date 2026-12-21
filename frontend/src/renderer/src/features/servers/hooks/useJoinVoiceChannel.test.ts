import { beforeEach, expect, it, vi } from 'vitest'

const join = vi.hoisted(() => vi.fn(async () => {}))
const toast = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: (pick: (s: unknown) => unknown) => pick({ joinVoiceChannel: join }) }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))

import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import type { Channel } from '../api/channels'
import type { ServerAccess } from '../lib/serverAccess'
import { useJoinVoiceChannel } from './useJoinVoiceChannel'

const click = (canConnect: boolean): void =>
  useJoinVoiceChannel({ canInChannel: () => canConnect } as unknown as ServerAccess, 's1')({ id: 'v1' } as Channel)

beforeEach(() => {
  vi.clearAllMocks()
  useBoasVindasStore.setState({ byServer: {}, open: null, dismissed: {} })
})

it('sem o aceite das regras, o clique no canal de voz abre as regras', () => {
  useBoasVindasStore.setState({ byServer: { s1: { rules_pending: true } as never } })
  click(false)
  expect(useBoasVindasStore.getState().open).toEqual({ serverId: 's1', mode: 'entry' })
  expect(toast.error).not.toHaveBeenCalled()
  expect(join).not.toHaveBeenCalled()
})

it('sem permissão por outro motivo avisa; com permissão entra', () => {
  click(false)
  expect(toast.error).toHaveBeenCalledWith('Você não tem permissão para entrar neste canal de voz.')
  click(true)
  expect(join).toHaveBeenCalledWith('v1')
})
