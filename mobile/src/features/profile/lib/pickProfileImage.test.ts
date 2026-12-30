import * as ImagePicker from 'expo-image-picker'
import { useCropStore } from '../store/cropStore'
import { pickProfileImage } from './pickProfileImage'

const mockReadBytes = jest.fn(() => new Uint8Array(6))
const mockClose = jest.fn()

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('expo-file-system', () => ({
  File: jest.fn().mockImplementation(() => ({ open: () => ({ readBytesSync: mockReadBytes, close: mockClose }) }))
}))

const launch = jest.mocked(ImagePicker.launchImageLibraryAsync)
const chosen = (asset: object) => launch.mockResolvedValueOnce({ canceled: false, assets: [asset] } as never)
const settle = () => new Promise((resolve) => setImmediate(resolve))
const gifHeader = (version: '87a' | '89a' = '89a') => Uint8Array.from(`GIF${version}`, (c) => c.charCodeAt(0))

describe('pickProfileImage', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockReadBytes.mockReturnValue(new Uint8Array(6))
    useCropStore.getState().finish(null)
  })

  it('GIF não passa pela edição do sistema, que tiraria a animação', async () => {
    chosen({ uri: 'file:///a.gif', fileName: 'a.gif', mimeType: 'image/gif', fileSize: 10 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(launch).toHaveBeenCalledWith(expect.objectContaining({ allowsEditing: false }))
    expect(useCropStore.getState().request).toEqual({ kind: 'avatar', file: { uri: 'file:///a.gif', name: 'a.gif', mimeType: 'image/gif' } })
    const cropped = { uri: 'file:///r.gif', name: 'r.gif', mimeType: 'image/gif' }
    useCropStore.getState().finish(cropped)
    expect(await picked).toEqual({ file: cropped })
  })

  it('detecta GIF pela extensão quando o seletor não informa mimeType', async () => {
    chosen({ uri: 'file:///cache/gato.GIF?t=1', fileName: 'gato.GIF', fileSize: 10 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(useCropStore.getState().request).toEqual({
      kind: 'avatar',
      file: { uri: 'file:///cache/gato.GIF?t=1', name: 'gato.GIF', mimeType: 'image/gif' }
    })
    useCropStore.getState().finish(null)
    await picked
  })

  it('detecta GIF pelos bytes do arquivo mesmo sem mimeType ou com tipo genérico/errado', async () => {
    mockReadBytes.mockReturnValueOnce(gifHeader('89a'))
    chosen({ uri: 'content://picker/123', fileName: 'avatar', mimeType: 'application/octet-stream', fileSize: 10 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(useCropStore.getState().request).toEqual({
      kind: 'avatar',
      file: { uri: 'content://picker/123', name: 'avatar', mimeType: 'image/gif' }
    })
    expect(mockClose).toHaveBeenCalledTimes(1)
    useCropStore.getState().finish(null)
    await picked

    mockReadBytes.mockReturnValueOnce(gifHeader('87a'))
    chosen({ uri: 'content://picker/456', fileName: 'foto.jpg', mimeType: 'image/jpeg', fileSize: 30 * 1024 * 1024 })
    expect(await pickProfileImage('avatar')).toEqual({ error: expect.stringContaining('esse GIF') })
  })

  it('mantém erro para formato não aceito e não trata erro de leitura do cabeçalho como GIF', async () => {
    mockReadBytes.mockImplementationOnce(() => {
      throw new Error('sem acesso')
    })
    chosen({ uri: 'content://picker/789', fileName: 'foto', fileSize: 10 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(useCropStore.getState().request?.file.mimeType).toBe('image/jpeg')
    useCropStore.getState().finish(null)
    await picked

    chosen({ uri: 'file:///a.bmp', fileName: 'a.bmp', mimeType: 'image/bmp', fileSize: 10 })
    expect(await pickProfileImage('avatar')).toEqual({ error: 'Use uma imagem PNG, JPG, GIF ou WebP.' })
  })

  it('desistir na galeria ou no recorte não faz nada', async () => {
    launch.mockResolvedValueOnce({ canceled: true, assets: null } as never)
    expect(await pickProfileImage('banner')).toBeNull()
    chosen({ uri: 'file:///a.png', mimeType: 'image/png' })
    const picked = pickProfileImage('banner')
    await settle()
    useCropStore.getState().finish(null)
    expect(await picked).toBeNull()
  })

  it('erro do seletor vira aviso, não some', async () => {
    launch.mockRejectedValueOnce(new Error('No Activity found'))
    expect(await pickProfileImage('avatar')).toEqual({ error: 'Não foi possível abrir essa imagem.' })
  })

  it('foto grande passa (o recorte a deixa pequena); GIF grande não', async () => {
    chosen({ uri: 'file:///a.jpg', mimeType: 'image/jpeg', fileSize: 30 * 1024 * 1024 })
    const picked = pickProfileImage('avatar')
    await settle()
    expect(useCropStore.getState().request).not.toBeNull()
    useCropStore.getState().finish(null)
    await picked
    chosen({ uri: 'file:///a.gif', mimeType: 'image/gif', fileSize: 30 * 1024 * 1024 })
    expect(await pickProfileImage('avatar')).toEqual({ error: expect.stringContaining('esse GIF') })
  })
})
