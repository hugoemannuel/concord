import type { PinnedMessage } from '../api/pins'
import { applyPinEvent, morePinsLabel } from './pins'

const pin = (id: string): PinnedMessage => ({ id, author_id: 'a', content: id, created_at: '', pinned_at: '' })

describe('fixadas', () => {
  it('"+N fixadas" só quando há mais de uma', () => {
    expect(morePinsLabel(1)).toBeNull()
    expect(morePinsLabel(2)).toBe('+1 fixada')
    expect(morePinsLabel(4)).toBe('+3 fixadas')
  })

  it('fixar põe no topo (sem repetir); desafixar tira; outro canal não mexe', () => {
    const list = [pin('a'), pin('b')]
    expect(applyPinEvent(list, 'c1', 'channel:pin:add', { channel_id: 'c1', message: pin('b') })?.map((p) => p.id)).toEqual(['b', 'a'])
    expect(applyPinEvent(list, 'c1', 'channel:pin:remove', { channel_id: 'c1', message_id: 'a' })?.map((p) => p.id)).toEqual(['b'])
    expect(applyPinEvent(list, 'c1', 'channel:pin:add', { channel_id: 'c2', message: pin('x') })).toBeNull()
    expect(applyPinEvent(list, 'c1', 'message:new', { channel_id: 'c1' })).toBeNull()
    expect(applyPinEvent(list, 'c1', 'channel:pin:add', null)).toBeNull()
  })
})
