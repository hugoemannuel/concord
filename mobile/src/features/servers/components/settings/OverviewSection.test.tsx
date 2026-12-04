import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as ImagePicker from 'expo-image-picker'
import { removeServerIcon, updateServer, uploadServerIcon } from '../../api/servers'
import { useServersStore } from '../../store/serversStore'
import { OverviewSection } from './OverviewSection'

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }))
jest.mock('../../api/servers', () => ({ updateServer: jest.fn(), uploadServerIcon: jest.fn(), removeServerIcon: jest.fn() }))

const server = { id: 's1', name: 'Sala', owner_id: 'eu', icon_url: '/icons/a.png' }

beforeEach(() => {
  jest.clearAllMocks()
  useServersStore.setState({ servers: [server] })
})

describe('OverviewSection', () => {
  it('renomear salva e troca na lista', async () => {
    jest.mocked(updateServer).mockResolvedValue({ ...server, name: 'Salão' })
    await render(<OverviewSection serverId="s1" />)
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Nome do servidor'), ' Salão ')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(useServersStore.getState().servers[0].name).toBe('Salão'))
    expect(updateServer).toHaveBeenCalledWith('s1', { name: 'Salão' })
  })

  it('trocar o ícone envia a imagem escolhida; desistir não envia', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({ canceled: true, assets: null }).mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file://i.png', fileName: 'i.png', mimeType: 'image/png' }] } as never)
    jest.mocked(uploadServerIcon).mockResolvedValue({ ...server, icon_url: '/icons/b.png' })
    await render(<OverviewSection serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Trocar ícone' })).not.toBeDisabled())
    expect(uploadServerIcon).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone' }))
    await waitFor(() => expect(useServersStore.getState().servers[0].icon_url).toBe('/icons/b.png'))
    expect(uploadServerIcon).toHaveBeenCalledWith('s1', { uri: 'file://i.png', name: 'i.png', mimeType: 'image/png' })
  })

  it('remover o ícone', async () => {
    jest.mocked(removeServerIcon).mockResolvedValue({ ...server, icon_url: undefined })
    await render(<OverviewSection serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover ícone' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remover ícone' })).toBeNull())
  })
})
