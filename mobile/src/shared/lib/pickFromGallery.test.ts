import * as ImagePicker from 'expo-image-picker'
import { useToastStore } from '../store/toastStore'
import { GALLERY_FAILED, pickFromGallery } from './pickFromGallery'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
const launch = jest.mocked(ImagePicker.launchImageLibraryAsync)

beforeEach(() => useToastStore.setState({ current: null }))

describe('pickFromGallery', () => {
  it('entrega as imagens escolhidas; desistir devolve lista vazia, sem aviso', async () => {
    launch.mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///a.png' }] } as never)
    expect(await pickFromGallery()).toEqual([{ uri: 'file:///a.png' }])
    launch.mockResolvedValueOnce({ canceled: true, assets: null } as never)
    expect(await pickFromGallery()).toEqual([])
    expect(useToastStore.getState().current).toBeNull()
  })

  // Regressão ("Failed to parse PhotoPicker result"): a foto que o Android não consegue ler (só na nuvem, apagada)
  // rejeitava sem ninguém tratar, e o botão parecia não fazer nada.
  it('foto que o Android não consegue ler: avisa e devolve lista vazia', async () => {
    launch.mockRejectedValueOnce(new Error('Failed to parse PhotoPicker result'))
    expect(await pickFromGallery({ allowsMultipleSelection: true })).toEqual([])
    expect(launch).toHaveBeenLastCalledWith({ mediaTypes: ['images'], allowsEditing: false, quality: 1, allowsMultipleSelection: true })
    expect(useToastStore.getState().current?.text).toBe(GALLERY_FAILED)
  })
})
