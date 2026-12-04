import { request } from '../../../shared/api/client'
import { uploadFile } from '../../../shared/api/upload'
import { deleteServerEmoji, deleteServerSticker, fetchServerEmojis, updateServerEmoji, updateServerSticker, uploadServerEmoji, uploadServerSticker } from './expressions'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))
jest.mock('../../../shared/api/upload', () => ({ uploadFile: jest.fn().mockResolvedValue({}) }))

const file = { uri: 'file://a.png', name: 'a.png', mimeType: 'image/png' }

beforeEach(() => jest.clearAllMocks())

describe('api das expressões', () => {
  it('emojis do servidor saem da lista de todos', async () => {
    jest.mocked(request).mockResolvedValue([{ server_id: 'x', emojis: [{ id: '1' }] }, { server_id: 's1', emojis: [{ id: '2' }] }])
    expect(await fetchServerEmojis('s1')).toEqual([{ id: '2' }])
    expect(await fetchServerEmojis('nenhum')).toEqual([])
  })

  it('envia, renomeia e apaga', async () => {
    jest.mocked(request).mockResolvedValue({})
    await uploadServerEmoji('s1', 'gato', file)
    expect(uploadFile).toHaveBeenCalledWith('/servers/s1/emojis', file, { name: 'gato' })
    await uploadServerSticker('s1', ' risada ', file)
    expect(uploadFile).toHaveBeenLastCalledWith('/servers/s1/stickers', file, { name: 'risada' })
    await updateServerEmoji('s1', 'e1', 'gata')
    expect(request).toHaveBeenLastCalledWith('/servers/s1/emojis/e1', { method: 'PATCH', body: '{"name":"gata"}' })
    await updateServerSticker('s1', 'f1', ' oi ')
    expect(request).toHaveBeenLastCalledWith('/servers/s1/stickers/f1', { method: 'PATCH', body: '{"name":"oi"}' })
    await deleteServerEmoji('s1', 'e1')
    await deleteServerSticker('s1', 'f1')
    expect(request).toHaveBeenLastCalledWith('/servers/s1/stickers/f1', { method: 'DELETE' })
  })
})
