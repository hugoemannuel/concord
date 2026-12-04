import { act, renderHook } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { uploadAttachment } from '../api/upload'
import { useVoiceSend } from './useVoiceSend'

jest.mock('../api/upload', () => ({ uploadAttachment: jest.fn() }))

const file = { uri: 'file:///g.m4a', name: 'gravacao.m4a', mimeType: 'audio/mp4', size: 0, duration_ms: 3000 }

describe('useVoiceSend', () => {
  it('sobe o áudio e manda a mensagem só com ele', async () => {
    jest.mocked(uploadAttachment).mockResolvedValue({ id: 'a1' } as never)
    const onSend = jest.fn().mockResolvedValue('ok')
    const { result } = await renderHook(() => useVoiceSend('channel:c1', onSend))
    let notice: string | null = 'x'
    await act(async () => {
      notice = await result.current.sendVoice(file)
    })
    expect(uploadAttachment).toHaveBeenCalledWith('channel:c1', file)
    expect(onSend).toHaveBeenCalledWith('', { attachmentIds: ['a1'] })
    expect(notice).toBeNull()
  })

  it('modo lento e falha no upload viram aviso', async () => {
    jest.mocked(uploadAttachment).mockResolvedValueOnce({ id: 'a1' } as never).mockRejectedValueOnce(new ApiError(413, 'grande'))
    const onSend = jest.fn().mockResolvedValue({ slowmode: 5 })
    const { result } = await renderHook(() => useVoiceSend('channel:c1', onSend))
    let first: string | null = null
    let second: string | null = null
    await act(async () => {
      first = await result.current.sendVoice(file)
      second = await result.current.sendVoice(file)
    })
    expect(first).toBe('Modo lento: aguarde 5 s para mandar outra mensagem.')
    expect(second).toBeTruthy()
  })
})
