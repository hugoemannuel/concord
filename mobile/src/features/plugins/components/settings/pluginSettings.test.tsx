import { fireEvent, render, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import * as authoring from '../../api/authoring'
import * as plugins from '../../api/plugins'
import { ApiError } from '../../../../shared/api/client'
import { testHosted, testPlugin } from '../../lib/pluginFixture'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { usePluginsStore } from '../../store/pluginsStore'
import { PluginLinkScreen } from '../PluginLinkScreen'
import { PluginsSection } from './PluginsSection'
import { ServerPluginsSection } from './ServerPluginsSection'

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useRouter: () => ({ push: jest.fn() }) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../auth/lib/secureTokens', () => ({}))
jest.mock('../../api/plugins')
jest.mock('../../api/authoring')

const ID = '0b0f5f0c-7f3c-4c7d-9b0a-0123456789ab'
const api = jest.mocked(plugins)
const mine = jest.mocked(authoring)

beforeEach(() => {
  // Só as chamadas ao servidor: zerar todos os mocks levaria junto os componentes do React Native.
  for (const fn of [...Object.values(api), ...Object.values(mine)]) if (jest.isMockFunction(fn)) fn.mockReset()
  usePluginsStore.setState({ byServer: {}, catalog: null })
  useMyPluginsStore.setState({ plugins: null, failed: false })
  api.fetchCatalog.mockResolvedValue([])
  api.fetchServerPlugins.mockResolvedValue([])
})

describe('Configurações do servidor, Plugins', () => {
  it('instala um da vitrine que ainda não está no servidor', async () => {
    api.fetchServerPlugins.mockResolvedValue([testPlugin()])
    api.fetchCatalog.mockResolvedValue([testPlugin(), testPlugin({ id: 'b', name: 'Enquete' }), testPlugin({ id: 'c', name: 'Pendente', status: 'pending' })])
    const view = await render(<ServerPluginsSection serverId="s1" />)
    await waitFor(() => expect(view.getByLabelText('Instalar Enquete')).toBeTruthy())
    expect(view.queryByLabelText('Instalar Placar')).toBeNull()
    expect(view.queryByText('Pendente')).toBeNull()
    await fireEvent.press(view.getByLabelText('Instalar Enquete'))
    await waitFor(() => expect(api.installPlugin).toHaveBeenCalledWith('s1', 'b'))
  })

  it('desinstalar pergunta antes só quando o plugin guarda dados', async () => {
    api.fetchServerPlugins.mockResolvedValue([testPlugin(), testPlugin({ id: 'b', name: 'Enquete', permissions: ['armazenamento'] })])
    const view = await render(<ServerPluginsSection serverId="s1" />)
    await waitFor(() => expect(view.getByLabelText('Desinstalar Enquete')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Desinstalar Enquete'))
    expect(view.getByText('O que o plugin guardou neste servidor vai ser apagado. Não dá para desfazer.')).toBeTruthy()
    expect(api.uninstallPlugin).not.toHaveBeenCalled()
    await fireEvent.press(view.getByLabelText('Desinstalar'))
    await waitFor(() => expect(api.uninstallPlugin).toHaveBeenCalledWith('s1', 'b'))
    await fireEvent.press(view.getByLabelText('Desinstalar Placar'))
    await waitFor(() => expect(api.uninstallPlugin).toHaveBeenCalledWith('s1', 'a'))
  })

  it('não carregou: avisa e tenta de novo', async () => {
    api.fetchCatalog.mockRejectedValueOnce(new Error('rede'))
    const view = await render(<ServerPluginsSection serverId="s1" />)
    await waitFor(() => expect(view.getByText('Não foi possível carregar os plugins.')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Tentar de novo'))
    await waitFor(() => expect(view.getByText('Nenhum plugin instalado neste servidor ainda.')).toBeTruthy())
  })
})

describe('Configurações, Plugins', () => {
  it('meus plugins: ligar o link, copiar e pedir a vitrine', async () => {
    mine.fetchMyPlugins.mockResolvedValue([testHosted({ id: ID, review_note: 'Arrume o nome.' })])
    mine.setPluginLink.mockResolvedValue(testHosted({ id: ID, link_enabled: true }))
    mine.requestListing.mockResolvedValue(testHosted({ id: ID, link_enabled: true, status: 'pending', review_version: 1 }))
    const view = await render(<PluginsSection />)
    await waitFor(() => expect(view.getByText('Recado do time: Arrume o nome.')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Usar e compartilhar Placar'))
    await fireEvent(view.getByLabelText('Quem tem o link pode instalar'), 'valueChange', true)
    await waitFor(() => expect(view.getByLabelText('Copiar link')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Copiar link'))
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`/plugins/${ID}$`)))
    await fireEvent.press(view.getByLabelText('Pedir para entrar na vitrine'))
    await waitFor(() => expect(view.getByText('O time da Salinha vai conferir a versão 1.')).toBeTruthy())
  })

  it('apagar pede confirmação e tira da lista', async () => {
    mine.fetchMyPlugins.mockResolvedValue([testHosted({ status: 'removed' })])
    mine.deletePlugin.mockResolvedValue(undefined)
    const view = await render(<PluginsSection />)
    await waitFor(() => expect(view.getByLabelText('Usar e compartilhar Placar')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Usar e compartilhar Placar'))
    expect(view.queryByLabelText('Instalar num servidor')).toBeNull()
    await fireEvent.press(view.getByLabelText('Apagar plugin'))
    expect(mine.deletePlugin).not.toHaveBeenCalled()
    await fireEvent.press(view.getByLabelText('Apagar'))
    await waitFor(() => expect(view.getByText('Você ainda não criou nenhum plugin.')).toBeTruthy())
  })

  it('vitrine: mostra o que pede e instala no servidor escolhido', async () => {
    mine.fetchMyPlugins.mockResolvedValue([])
    api.fetchCatalog.mockResolvedValue([testPlugin({ permissions: ['internet'] })])
    api.fetchInstallTargets.mockResolvedValue([{ id: 's1', name: 'Turma', icon_url: null, installed: false }, { id: 's2', name: 'Time', icon_url: null, installed: true }])
    const view = await render(<PluginsSection />)
    await fireEvent.press(view.getByLabelText('Vitrine'))
    await waitFor(() => expect(view.getByLabelText('Instalar Placar num servidor')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Instalar Placar num servidor'))
    await waitFor(() => expect(view.getByLabelText('Instalar em Turma')).toBeTruthy())
    expect(view.getByText('Acessar a internet')).toBeTruthy()
    expect(view.getByLabelText('Instalado em Time').props.accessibilityState.disabled).toBe(true)
    await fireEvent.press(view.getByLabelText('Instalar em Turma'))
    await waitFor(() => expect(api.installPlugin).toHaveBeenCalledWith('s1', 'a'))
  })

  it('meus plugins não carregou: tenta de novo', async () => {
    mine.fetchMyPlugins.mockRejectedValueOnce(new Error('rede')).mockResolvedValue([])
    const view = await render(<PluginsSection />)
    await waitFor(() => expect(view.getByText('Não foi possível carregar os seus plugins.')).toBeTruthy())
    await fireEvent.press(view.getByLabelText('Tentar de novo'))
    await waitFor(() => expect(view.getByText('Você ainda não criou nenhum plugin.')).toBeTruthy())
  })
})

describe('link de plugin', () => {
  it('mostra o plugin e onde instalar', async () => {
    api.fetchPlugin.mockResolvedValue(testHosted({ id: ID }))
    api.fetchInstallTargets.mockResolvedValue([])
    const view = await render(<PluginLinkScreen pluginId={ID.toUpperCase()} onBack={jest.fn()} />)
    await waitFor(() => expect(view.getByText(/Você não gerencia nenhum servidor/)).toBeTruthy())
    expect(api.fetchPlugin).toHaveBeenCalledWith(ID)
    expect(view.getByText('Não verificado')).toBeTruthy()
  })

  it('tirado do ar diz o motivo; link torto nem pergunta ao servidor', async () => {
    api.fetchPlugin.mockRejectedValue(new ApiError(410, 'cru', 'removed'))
    const gone = await render(<PluginLinkScreen pluginId={ID} onBack={jest.fn()} />)
    await waitFor(() => expect(gone.getByText('Este plugin foi tirado do ar pelo time da Salinha.')).toBeTruthy())
    api.fetchPlugin.mockClear()
    const wrong = await render(<PluginLinkScreen pluginId="placar" onBack={jest.fn()} />)
    expect(wrong.getByText('Este link de plugin não vale.')).toBeTruthy()
    expect(api.fetchPlugin).not.toHaveBeenCalled()
  })
})
