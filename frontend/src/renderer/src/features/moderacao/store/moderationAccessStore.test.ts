import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchModerationAccess = vi.hoisted(() => vi.fn())
vi.mock('../api/direct', () => ({ fetchModerationAccess }))

import { useModerationAccessStore } from './moderationAccessStore'

const state = (): boolean[] => {
  const s = useModerationAccessStore.getState()
  return [s.canPunish, s.canGrant]
}

describe('moderationAccessStore', () => {
  beforeEach(() => useModerationAccessStore.getState().reset())

  it('guarda o acesso e mantém o que tinha se a rede falha', async () => {
    fetchModerationAccess.mockResolvedValueOnce({ can_punish: true, can_grant: false })
    await useModerationAccessStore.getState().load()
    expect(state()).toEqual([true, false])
    fetchModerationAccess.mockRejectedValueOnce(new Error('rede'))
    await useModerationAccessStore.getState().load()
    expect(state()).toEqual([true, false])
  })

  it('a resposta da conta anterior não vale depois de sair', async () => {
    let answer: (access: unknown) => void = () => {}
    fetchModerationAccess.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const pending = useModerationAccessStore.getState().load()
    useModerationAccessStore.getState().reset()
    answer({ can_punish: true, can_grant: true })
    await pending
    expect(state()).toEqual([false, false])
  })
})
