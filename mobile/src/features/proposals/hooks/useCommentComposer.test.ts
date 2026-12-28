import { act, renderHook } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { createProposalComment, uploadCommentAttachment } from '../api/proposals'
import { commentFixture } from '../lib/proposalFixture'
import { useCommentStore } from '../store/commentStore'
import { useCommentComposer } from './useCommentComposer'

jest.mock('expo-secure-store')
jest.mock('../api/proposals')

const foto = { uri: 'file:///foto.png', name: 'foto.png', mimeType: 'image/png', size: 10 }
const audio = { uri: 'file:///voz.m4a', name: 'voz.m4a', mimeType: 'audio/mp4', size: 10 }
const onSent = jest.fn()
const open = () => renderHook(() => useCommentComposer('p1', null, onSent))

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState(useToastStore.getInitialState(), true)
  useCommentStore.getState().reset()
  jest.mocked(uploadCommentAttachment).mockResolvedValue({ id: 'a1' } as never)
  jest.mocked(createProposalComment).mockResolvedValue(commentFixture())
})

it('comentar com anexo manda o anexo e o tira do campo', async () => {
  const { result } = await open()
  await act(async () => result.current.attachments.addFiles([foto]))
  await act(async () => result.current.send())
  expect(createProposalComment).toHaveBeenCalledWith('p1', '', [], null, ['a1'])
  expect(result.current.attachments.drafts).toEqual([])
  expect(result.current.empty).toBe(true)
})

it('áudio: diz se saiu ou não, para a gravação não se perder', async () => {
  const { result } = await open()
  let sent: boolean | undefined
  await act(async () => void (sent = await result.current.sendVoice(audio)))
  expect(sent).toBe(true)
  expect(onSent).toHaveBeenCalledTimes(1)
  jest.mocked(uploadCommentAttachment).mockRejectedValue(new ApiError(413, 'x'))
  await act(async () => void (sent = await result.current.sendVoice(audio)))
  expect(sent).toBe(false)
  expect(useToastStore.getState().current).not.toBeNull()
  expect(onSent).toHaveBeenCalledTimes(1)
})
