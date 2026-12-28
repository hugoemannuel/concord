import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as ImagePicker from 'expo-image-picker'
import { showToast } from '../../../../shared/store/toastStore'
import type { Aviso } from '../../api/avisos'
import * as api from '../../api/avisosAdmin'
import { AvisosTab } from './AvisosTab'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../api/avisosAdmin')

const sent: Aviso = { id: 'a1', title: 'Manutenção', text: 't', image_url: '', button_label: '', button_target: '', created_at: '2026-12-01T10:00:00Z', expires_at: '2999-01-01T00:00:00Z' }
const pick = (asset: object) => jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [asset] } as never)
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(api.fetchAvisoHistory).mockResolvedValue([sent])
})

async function write(): Promise<void> {
  await render(<AvisosTab />)
  await fireEvent.changeText(await screen.findByLabelText('Título'), 'Novidade')
  await fireEvent.changeText(screen.getByLabelText('Texto'), 'Chegou.')
}

describe('AvisosTab', () => {
  it('só envia depois de confirmar, com a imagem no mesmo pedido, e o formulário volta vazio', async () => {
    jest.mocked(api.sendAviso).mockResolvedValue(sent)
    pick({ uri: 'file:///a.png', fileName: 'a.png', mimeType: 'image/png', fileSize: 10 })
    await write()
    await fireEvent.press(button('Adicionar imagem (opcional)'))
    await screen.findByRole('button', { name: 'Trocar imagem' })
    await fireEvent.press(button('Enviar aviso'))
    expect(screen.getByText(/O aviso “Novidade” aparece agora/)).toBeOnTheScreen()
    expect(api.sendAviso).not.toHaveBeenCalled()
    await fireEvent.press(button('Enviar agora'))
    expect(api.sendAviso).toHaveBeenCalledWith({ title: 'Novidade', text: 'Chegou.', days: 7, button_target: '', button_label: '' }, { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' })
    await waitFor(() => expect(screen.getByLabelText('Título')).toHaveDisplayValue(''))
    expect(screen.queryByText('Enviar para todo mundo?')).toBeNull()
  })

  it('falhou: o que foi escrito continua lá', async () => {
    jest.mocked(api.sendAviso).mockRejectedValue(new Error('rede'))
    await write()
    await fireEvent.press(button('Enviar aviso'))
    await fireEvent.press(button('Enviar agora'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith('Não foi possível enviar o aviso.', 'error'))
    expect(screen.getByLabelText('Título')).toHaveDisplayValue('Novidade')
  })

  it('imagem grande demais é recusada antes de enviar', async () => {
    pick({ uri: 'file:///a.png', mimeType: 'image/png', fileSize: 9 * 1024 * 1024 })
    await write()
    await fireEvent.press(button('Adicionar imagem (opcional)'))
    await waitFor(() => expect(showToast).toHaveBeenCalledWith(expect.stringContaining('9 MB'), 'error'))
    expect(screen.queryByRole('button', { name: 'Trocar imagem' })).toBeNull()
  })

  it('encerrar confirma com o título', async () => {
    jest.mocked(api.endAviso).mockResolvedValue(undefined)
    await render(<AvisosTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Encerrar o aviso Manutenção' }))
    expect(screen.getByText(/Quem ainda não viu “Manutenção”/)).toBeOnTheScreen()
    await fireEvent.press(button('Encerrar aviso'))
    expect(api.endAviso).toHaveBeenCalledWith('a1')
  })
})
