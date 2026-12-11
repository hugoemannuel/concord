import { beforeEach, describe, expect, it } from 'vitest'
import { useLiveSoloStore } from './liveSoloStore'

describe('liveSoloStore', () => {
  beforeEach(() => useLiveSoloStore.setState({ soloId: null }))

  it('liga o "só esta" numa live e desliga no segundo clique', () => {
    useLiveSoloStore.getState().toggle('ana')
    expect(useLiveSoloStore.getState().soloId).toBe('ana')
    useLiveSoloStore.getState().toggle('ana')
    expect(useLiveSoloStore.getState().soloId).toBeNull()
  })

  it('trocar de live troca o solo', () => {
    useLiveSoloStore.getState().toggle('ana')
    useLiveSoloStore.getState().toggle('bia')
    expect(useLiveSoloStore.getState().soloId).toBe('bia')
  })

  it('esquece o solo quando a live acaba', () => {
    useLiveSoloStore.getState().toggle('ana')
    useLiveSoloStore.getState().prune(['ana', 'bia'])
    expect(useLiveSoloStore.getState().soloId).toBe('ana')
    useLiveSoloStore.getState().prune(['bia'])
    expect(useLiveSoloStore.getState().soloId).toBeNull()
  })
})
