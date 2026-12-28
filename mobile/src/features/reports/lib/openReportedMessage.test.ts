import { useSearchStore } from '../../search/store/searchStore'
import type { Channel } from '../../servers/api/channels'
import { useServersStore } from '../../servers/store/serversStore'
import type { ReportItem } from '../api/reports'
import { openReportedMessage } from './openReportedMessage'

const report = (over: Partial<ReportItem> = {}) => ({ id: 'r1', channel_id: 'c1', message_id: 'm1', evidence_snapshot: { message: { channel_name: 'geral' } }, ...over }) as ReportItem

beforeEach(() => {
  useSearchStore.getState().clearJump()
  useServersStore.setState({ channelsByServer: { s1: [{ id: 'c1', name: 'geral', type: 'text' } as Channel] }, loadChannels: jest.fn().mockResolvedValue(undefined) })
})

it('abre o canal e pede o pulo até a mensagem', async () => {
  const push = jest.fn()
  await openReportedMessage(report(), 's1', push)
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/canal/[channelId]', params: expect.objectContaining({ channelId: 'c1', serverId: 's1' }) }))
  expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
})

it('sala que não está na lista de canais é um tópico', async () => {
  const push = jest.fn()
  await openReportedMessage(report({ channel_id: 't1' }), 's1', push)
  expect(push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/topico/[topicId]', params: expect.objectContaining({ topicId: 't1', name: 'geral' }) }))
})

it('denúncia de perfil não abre nada', async () => {
  const push = jest.fn()
  await openReportedMessage(report({ channel_id: null }), 's1', push)
  expect(push).not.toHaveBeenCalled()
  expect(useSearchStore.getState().pendingJump).toBeNull()
})
