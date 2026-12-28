import { request } from '../../../shared/api/client'
import { sendChannelMessage, sendConversationMessage } from '../../chat/api/messages'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn().mockResolvedValue({ id: 'm1' }) }))

const sentTo = () => jest.mocked(request).mock.calls.map(([path, init]) => [path, JSON.parse(String(init?.body)).content])

describe('mandar /tts', () => {
  beforeEach(() => jest.clearAllMocks())

  it('"/tts oi" vai pela rota da sala que fala; o resto, pela comum', async () => {
    await sendChannelMessage('c1', '/tts oi')
    await sendConversationMessage('d1', '/tts oi')
    await sendChannelMessage('c1', 'oi')
    await sendChannelMessage('c1', '/tts oi', { attachmentIds: ['a1'] })
    expect(sentTo()).toEqual([
      ['/channels/c1/tts', 'oi'],
      ['/conversations/d1/tts', 'oi'],
      ['/channels/c1/messages', 'oi'],
      ['/channels/c1/messages', '/tts oi']
    ])
  })
})
