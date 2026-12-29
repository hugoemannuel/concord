import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import { createServer, joinServerByCode, listServers, uploadServerIcon } from '../api/servers'
import { useServersStore } from '../store/serversStore'
import { CreateServerSheet } from './CreateServerSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
jest.mock('../api/servers', () => ({ uploadServerIcon: jest.fn(), createServer: jest.fn(), joinServerByCode: jest.fn(), listServers: jest.fn() }))

beforeEach(() => {
  jest.clearAllMocks()
  useServersStore.setState(useServersStore.getInitialState(), true)
  useToastStore.setState({ current: null })
})

describe('CreateServerSheet', () => {
  it('criar: põe na lista, avisa e abre o servidor novo', async () => {
    jest.mocked(createServer).mockResolvedValue({ id: 's9', name: 'Brothers', owner_id: 'eu' })
    const onDone = jest.fn()
    const onClose = jest.fn()
    await render(<CreateServerSheet onClose={onClose} onDone={onDone} />)
    expect(screen.getByRole('button', { name: 'Criar servidor' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Nome do servidor'), '  Brothers ')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar servidor' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('s9'))
    expect(createServer).toHaveBeenCalledWith({ name: 'Brothers' })
    expect(onClose).toHaveBeenCalled()
    expect(useServersStore.getState().servers[0].id).toBe('s9')
    expect(useToastStore.getState().current?.text).toBe('Servidor "Brothers" criado com sucesso!')
  })

  it('com ícone: mostra o escolhido, deixa tirar e envia depois de criar', async () => {
    const file = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' }
    jest.mocked(pickProfileImage).mockResolvedValue({ file })
    jest.mocked(createServer).mockResolvedValue({ id: 's9', name: 'Brothers', owner_id: 'eu' })
    jest.mocked(uploadServerIcon).mockResolvedValue({ id: 's9', name: 'Brothers', owner_id: 'eu', icon_url: '/icons/a.png' })
    await render(<CreateServerSheet onClose={jest.fn()} onDone={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Nome do servidor'), 'Brothers')
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar ícone' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Remover ícone' }))
    expect(screen.queryByRole('button', { name: 'Remover ícone' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar ícone' }))
    await screen.findByRole('button', { name: 'Remover ícone' })
    await fireEvent.press(screen.getByRole('button', { name: 'Criar servidor' }))
    await waitFor(() => expect(uploadServerIcon).toHaveBeenCalledWith('s9', file))
    await waitFor(() => expect(useServersStore.getState().servers[0].icon_url).toBe('/icons/a.png'))
  })

  it('entrar com o link colado: entra, recarrega a lista e abre', async () => {
    jest.mocked(joinServerByCode).mockResolvedValue({ id: 's2', name: 'Outro', owner_id: 'x' })
    jest.mocked(listServers).mockResolvedValue([{ id: 's2', name: 'Outro', owner_id: 'x' }])
    const onDone = jest.fn()
    await render(<CreateServerSheet onClose={jest.fn()} onDone={onDone} />)
    await fireEvent.changeText(screen.getByLabelText('Código ou link de convite'), 'https://app-salinha.bhrx.com.br/convite/k7p2qx9m')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith('s2'))
    expect(joinServerByCode).toHaveBeenCalledWith('K7P2QX9M')
  })

  it('código inválido avisa e não fecha', async () => {
    const onClose = jest.fn()
    await render(<CreateServerSheet onClose={onClose} onDone={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Código ou link de convite'), 'x')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Link ou código de convite inválido.'))
    expect(onClose).not.toHaveBeenCalled()
  })
})
