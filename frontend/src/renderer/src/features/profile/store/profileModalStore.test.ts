import { beforeEach, describe, expect, it } from 'vitest'
import { useProfileCardStore } from './profileCardStore'
import { useProfileModalStore } from './profileModalStore'

describe('profileModalStore', () => {
  beforeEach(() => {
    useProfileCardStore.setState({ target: null })
    useProfileModalStore.setState({ target: null })
  })

  it('abre o modal com o alvo informado e fecha ao chamar close', () => {
    useProfileModalStore.getState().open({
      userId: 'u2',
      name: 'Fake',
      username: 'fake',
      initialTab: 'servers'
    })
    expect(useProfileModalStore.getState().target).toEqual({
      userId: 'u2',
      name: 'Fake',
      username: 'fake',
      initialTab: 'servers'
    })

    useProfileModalStore.getState().close()
    expect(useProfileModalStore.getState().target).toBeNull()
  })

  it('fecha o cartão flutuante quando abre a tela de perfil completo', () => {
    useProfileCardStore.getState().open({
      userId: 'u2',
      name: 'Fake',
      side: 'right',
      anchor: { top: 0, left: 0, right: 10, bottom: 10 }
    })
    expect(useProfileCardStore.getState().target).not.toBeNull()

    useProfileModalStore.getState().open({ userId: 'u2', name: 'Fake' })
    expect(useProfileCardStore.getState().target).toBeNull()
    expect(useProfileModalStore.getState().target?.userId).toBe('u2')
  })
})
