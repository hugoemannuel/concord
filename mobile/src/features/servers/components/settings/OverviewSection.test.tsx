import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { pickProfileImage } from '../../../profile/lib/pickProfileImage'
import { removeServerIcon, updateServer, uploadServerIcon } from '../../api/servers'
import { useServersStore } from '../../store/serversStore'
import { OverviewSection } from './OverviewSection'

jest.mock('../../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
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
    expect(screen.queryByRole('button', { name: 'Salvar' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Nome do servidor'), ' Salão ')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(useServersStore.getState().servers[0].name).toBe('Salão'))
    expect(updateServer).toHaveBeenCalledWith('s1', { name: 'Salão' })
  })

  it('trocar o ícone envia a imagem recortada; desistir ou imagem que não serve não envia', async () => {
    const file = { uri: 'file://i.webp', name: 'i.webp', mimeType: 'image/webp' }
    jest.mocked(pickProfileImage).mockResolvedValueOnce(null).mockResolvedValueOnce({ error: 'Não serve.' }).mockResolvedValueOnce({ file })
    jest.mocked(uploadServerIcon).mockResolvedValue({ ...server, icon_url: '/icons/b.png' })
    await render(<OverviewSection serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Trocar ícone' })).not.toBeDisabled())
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não serve.'))
    expect(uploadServerIcon).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Trocar ícone' }))
    await waitFor(() => expect(useServersStore.getState().servers[0].icon_url).toBe('/icons/b.png'))
    expect(uploadServerIcon).toHaveBeenCalledWith('s1', file)
  })

  it('remover o ícone', async () => {
    jest.mocked(removeServerIcon).mockResolvedValue({ ...server, icon_url: undefined })
    await render(<OverviewSection serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Remover ícone' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remover ícone' })).toBeNull())
  })
})
