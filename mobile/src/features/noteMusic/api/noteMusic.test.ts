import { File } from 'expo-file-system'
import { request } from '../../../shared/api/client'
import { deleteServerNoteMusic, uploadNoteMusic, uploadServerNoteMusic } from './noteMusic'

const mockFile = { uri: 'file:///cache/trecho', exists: true, create: jest.fn(), write: jest.fn(async () => {}), delete: jest.fn() }
jest.mock('expo-file-system', () => ({ File: jest.fn(() => mockFile), Paths: { cache: '/cache' } }))
jest.mock('../../../shared/api/client', () => ({ request: jest.fn(async () => ({ id: 'eu' })) }))

const clip = { base64: 'AQL/', mimeType: 'audio/webm', durationMs: 30_000 }

beforeEach(() => {
  jest.clearAllMocks()
  global.fetch = jest.fn(async () => ({ blob: async () => 'corpo' })) as never
})

it('manda o trecho como corpo, com o nome na URL, e apaga o arquivo temporário', async () => {
  await uploadNoteMusic(clip, 'Pão & Circo')
  expect(File).toHaveBeenCalledTimes(1)
  expect(mockFile.write).toHaveBeenCalledWith('AQL/', { encoding: 'base64' })
  expect(request).toHaveBeenCalledWith('/users/me/note-music?duration_ms=30000&title=P%C3%A3o%20%26%20Circo', {
    method: 'POST',
    timeoutMs: 90_000,
    headers: { 'Content-Type': 'audio/webm' },
    body: 'corpo'
  })
  expect(mockFile.delete).toHaveBeenCalledTimes(1)
})

it('no servidor, a rota é a do perfil de lá; erro também apaga o arquivo', async () => {
  jest.mocked(request).mockRejectedValueOnce(new Error('rede'))
  await expect(uploadServerNoteMusic('s1', clip, 'Uma')).rejects.toThrow('rede')
  expect(mockFile.delete).toHaveBeenCalledTimes(1)
  await deleteServerNoteMusic('s1')
  expect(request).toHaveBeenLastCalledWith('/servers/s1/my-profile/note-music', { method: 'DELETE' })
})
