import { realtime } from '../../../shared/api/realtime'
import { joinRoom } from './roomSubscriptions'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { subscribe: jest.fn(), unsubscribe: jest.fn() } }))

describe('joinRoom', () => {
  it('a mesma sala em duas telas só é largada quando a última fecha', () => {
    const first = joinRoom('channel:c1')
    const second = joinRoom('channel:c1')
    second()
    expect(realtime.unsubscribe).not.toHaveBeenCalled()
    first()
    expect(realtime.unsubscribe).toHaveBeenCalledWith('channel:c1')
  })
})
