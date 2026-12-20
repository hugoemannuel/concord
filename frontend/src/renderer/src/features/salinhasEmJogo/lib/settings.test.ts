import { describe, expect, it } from 'vitest'
import { applyChange } from './settings'

describe('applyChange', () => {
  const s = { enabled: true, post_channel_id: 'g' }
  it('muda só o que veio; "" volta o canal ao padrão', () => {
    expect(applyChange(s, { enabled: false })).toEqual({ enabled: false, post_channel_id: 'g' })
    expect(applyChange(s, { post_channel_id: 'c' })).toEqual({ enabled: true, post_channel_id: 'c' })
    expect(applyChange(s, { post_channel_id: '' })).toEqual({ enabled: true, post_channel_id: null })
  })
})
