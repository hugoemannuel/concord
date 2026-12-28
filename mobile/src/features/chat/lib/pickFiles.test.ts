import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { useToastStore } from '../../../shared/store/toastStore'
import { pickDocuments, pickFromCamera, pickFromGallery } from './pickFiles'

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn()
}))
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }))

jest.mock('expo-file-system', () => ({
  File: function File(uri: string) {
    if (uri.includes('sumiu')) throw new Error('não existe')
    return { size: 77 }
  }
}))

const asset = { uri: 'file:///x/foto.jpg', fileName: 'foto.jpg', mimeType: 'image/jpeg', fileSize: 500, width: 40, height: 30 }

describe('seletores de arquivo', () => {
  beforeEach(() => jest.clearAllMocks())

  it('galeria: converte os itens (medidas e duração incluídas); cancelar dá lista vazia', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: false, assets: [asset, { uri: 'file:///x/v.mp4', duration: 1234.4 }] } as never)
    expect(await pickFromGallery()).toEqual([
      { uri: 'file:///x/foto.jpg', name: 'foto.jpg', mimeType: 'image/jpeg', size: 500, width: 40, height: 30 },
      { uri: 'file:///x/v.mp4', name: 'v.mp4', mimeType: '', size: 77, duration_ms: 1234 }
    ])
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: true, assets: null } as never)
    expect(await pickFromGallery()).toEqual([])
  })

  it('câmera: sem permissão não abre; com permissão devolve a foto', async () => {
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: false } as never)
    expect(await pickFromCamera()).toEqual([])
    expect(useToastStore.getState().current?.text).toBe('Sem permissão da câmera. Libere nas configurações do Android.')
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled()
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: true } as never)
    jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({ canceled: false, assets: [asset] } as never)
    expect(await pickFromCamera()).toHaveLength(1)
    jest.mocked(ImagePicker.requestCameraPermissionsAsync).mockResolvedValueOnce({ granted: true } as never)
    jest.mocked(ImagePicker.launchCameraAsync).mockResolvedValueOnce({ canceled: true, assets: null } as never)
    expect(await pickFromCamera()).toEqual([])
  })

  it('arquivos: qualquer tipo, vários por vez; sem o tamanho informado, lê do arquivo; cancelar dá lista vazia', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 9 }, { uri: 'file:///b.zip', name: 'b.zip' }, { uri: 'file:///sumiu', name: 'sumiu' }]
    } as never)
    expect(await pickDocuments()).toEqual([
      { uri: 'file:///a.pdf', name: 'a.pdf', mimeType: 'application/pdf', size: 9 },
      { uri: 'file:///b.zip', name: 'b.zip', mimeType: '', size: 77 },
      { uri: 'file:///sumiu', name: 'sumiu', mimeType: '', size: 0 }
    ])
    expect(DocumentPicker.getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({ type: '*/*', multiple: true }))
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValueOnce({ canceled: true } as never)
    expect(await pickDocuments()).toEqual([])
  })
})
