import { act, fireEvent, render, waitFor } from '@testing-library/react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { injected } from '../../../../tests/mocks/webview'
import { useAuthStore } from '../../auth/store/authStore'
import * as review from '../api/review'
import * as messages from '../api/messages'
import * as plugins from '../api/plugins'
import { testHosted, testPlugin } from '../lib/pluginFixture'
import { LOAD_TIMEOUT_MS } from '../lib/panelState'
import { useOpenPluginStore } from '../store/openPluginStore'
import { usePluginsStore } from '../store/pluginsStore'
import { PluginsOption } from './channel/PluginsOption'
import { PluginsSheet } from './channel/PluginsSheet'
import { OpenPluginScreen } from './OpenPluginScreen'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens', () => ({}))
jest.mock('../api/plugins')
jest.mock('../api/messages')
jest.mock('../api/review')

const place = { serverId: 's1', channelId: 'c1', channelName: 'geral' }
const KEY = 'a'.repeat(48)
const installed = (list: ReturnType<typeof testPlugin>[]) => usePluginsStore.setState({ byServer: { s1: list } })

beforeEach(() => {
  jest.clearAllMocks()
  injected.length = 0
  jest.mocked(plugins.setPluginEnabled).mockResolvedValue(undefined)
  jest.mocked(plugins.fetchServerPlugins).mockResolvedValue([])
  useAuthStore.setState({ user: { id: 'me', username: 'ana' } as never })
  useOpenPluginStore.getState().close()
})

describe('plugins nas opções do canal', () => {
  it('a opção só existe onde há plugin instalado', async () => {
    installed([])
    const view = await render(<PluginsOption serverId="s1" onPress={jest.fn()} />)
    expect(view.queryByLabelText('Plugins')).toBeNull()
    await act(async () => installed([testPlugin()]))
    expect(view.getByLabelText('Plugins')).toBeTruthy()
  })

  it('ligar um plugin guardado na Salinha pergunta antes, com o aviso e o que ele pede', async () => {
    installed([testHosted({ enabled: false, permissions: ['mensagens.enviar'] })])
    const view = await render(<PluginsSheet place={place} onClose={jest.fn()} />)
    await fireEvent(view.getByLabelText('Placar'), 'valueChange', true)
    expect(view.getByText('Ligar Placar?')).toBeTruthy()
    expect(view.getByText('Mandar mensagem em seu nome')).toBeTruthy()
    expect(view.getByText(/não conferiu este plugin/)).toBeTruthy()
    await fireEvent.press(view.getByLabelText('Agora não'))
    expect(plugins.setPluginEnabled).not.toHaveBeenCalled()

    await fireEvent(view.getByLabelText('Placar'), 'valueChange', true)
    await fireEvent.press(view.getByLabelText('Ligar'))
    await waitFor(() => expect(plugins.setPluginEnabled).toHaveBeenCalledWith('s1', 'a', true, ['mensagens.enviar']))
  })

  it('desligar vai direto; desligado não abre', async () => {
    installed([testPlugin()])
    const view = await render(<PluginsSheet place={place} onClose={jest.fn()} />)
    await fireEvent(view.getByLabelText('Placar'), 'valueChange', false)
    await waitFor(() => expect(plugins.setPluginEnabled).toHaveBeenCalledWith('s1', 'a', false, undefined))
    await fireEvent.press(view.getByLabelText('Abrir Placar'))
    expect(mockPush).not.toHaveBeenCalled()
  })

  it('tocar num ligado abre neste canal; se a versão nova pede mais, pergunta antes', async () => {
    installed([testHosted({ permissions: ['contexto', 'avisos'], granted: ['contexto'] })])
    const onClose = jest.fn()
    const view = await render(<PluginsSheet place={place} onClose={onClose} />)
    await fireEvent.press(view.getByLabelText('Abrir Placar'))
    expect(view.getByText('Placar quer mais permissões')).toBeTruthy()
    expect(view.queryByText('Saber quem você é e onde está')).toBeNull()
    expect(mockPush).not.toHaveBeenCalled()
    await fireEvent.press(view.getByLabelText('Aceitar'))
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/plugins/aberto'))
    expect(useOpenPluginStore.getState().open).toEqual({ place, pluginId: 'a' })
    expect(onClose).toHaveBeenCalled()
  })
})

describe('plugin aberto', () => {
  const show = async (plugin = testHosted({ permissions: ['mensagens.enviar'], granted: ['mensagens.enviar'] })) => {
    installed([plugin])
    useOpenPluginStore.getState().show({ place, pluginId: 'a' })
    const onBack = jest.fn()
    const view = await render(<OpenPluginScreen onBack={onBack} />)
    const send = (data: string) => fireEvent(view.getByTestId('webview'), 'message', { nativeEvent: { data } })
    const instance = () => /"instancia":"([^"]+)"/.exec(view.getByTestId('webview').props.source.html)![1]
    return { view, onBack, send, instance }
  }

  it('a WebView não sai do lugar, não guarda nada e não vê arquivos nem cookies', async () => {
    const { view } = await show()
    const { props } = view.getByTestId('webview')
    expect(props.onShouldStartLoadWithRequest({ url: 'https://golpe.test' })).toBe(false)
    expect(props).toMatchObject({
      originWhitelist: ['*'],
      allowFileAccess: false,
      cacheEnabled: false,
      domStorageEnabled: false,
      sharedCookiesEnabled: false,
      thirdPartyCookiesEnabled: false,
      webviewDebuggingEnabled: false
    })
    expect(props.source.baseUrl).toBe('http://localhost/')
    expect(props.injectedJavaScript).toBeUndefined()
  })

  it('nada da conta vai na página: nem token, nem nome', async () => {
    useAuthStore.setState({ accessToken: 'segredo-token', user: { id: 'me', username: 'ana', email: 'a@b.c' } as never })
    const { view } = await show()
    const { html } = view.getByTestId('webview').props.source
    for (const secret of ['segredo-token', 'a@b.c', '"ana"']) expect(html).not.toContain(secret)
  })

  it('link do plugin abre no navegador, e só se for site', async () => {
    const openURL = jest.mocked(openBrowserAsync).mockClear()
    const { view } = await show()
    const { onOpenWindow } = view.getByTestId('webview').props
    for (const targetUrl of ['intent://x', 'file:///data', 'javascript:alert(1)', 'https://site.test/a']) onOpenWindow({ nativeEvent: { targetUrl } })
    expect(openURL.mock.calls.map(([url]) => url)).toEqual(['https://site.test/a'])
  })

  it('mandar mensagem mostra o texto e espera a pessoa', async () => {
    jest.mocked(messages.sendPluginMessage).mockResolvedValue({ id: 'm1' } as never)
    const { view, send, instance } = await show()
    const call = JSON.stringify({ tipo: 'pedido', pedido: { instancia: instance(), id: 1, metodo: 'mensagens.enviar', params: { texto: 'oi, gente' } } })
    await send(`chave:${KEY}`)
    await send(call)
    expect(view.queryByText('Mandar esta mensagem?')).toBeNull()
    await send(KEY + call)
    await waitFor(() => expect(view.getByText('oi, gente')).toBeTruthy())
    expect(messages.sendPluginMessage).not.toHaveBeenCalled()
    await fireEvent.press(view.getByLabelText('Mandar'))
    await waitFor(() => expect(messages.sendPluginMessage).toHaveBeenCalledWith('c1', 'oi, gente'))
    await waitFor(() => expect(injected.at(-1)).toContain('"resultado":{"id":"m1"}'))
  })

  it('saiu do lugar: tira a página e oferece abrir de novo', async () => {
    const { view, send } = await show()
    await send(`chave:${KEY}`)
    await send(`${KEY}{"tipo":"saiu"}`)
    expect(view.getByText('O plugin tentou abrir outra página no lugar dele.')).toBeTruthy()
    expect(view.queryByTestId('webview')).toBeNull()
    await fireEvent.press(view.getByLabelText('Abrir de novo'))
    expect(view.getByTestId('webview')).toBeTruthy()
  })

  it('demorou para abrir: avisa; carregou: tira o aviso', async () => {
    jest.useFakeTimers()
    try {
      const { view, send } = await show()
      await act(async () => jest.advanceTimersByTime(LOAD_TIMEOUT_MS))
      expect(view.getByText('Não deu para abrir este plugin agora.')).toBeTruthy()
      await send(`chave:${KEY}`)
      await send(`${KEY}{"tipo":"carregou"}`)
      expect(view.queryByText('Não deu para abrir este plugin agora.')).toBeNull()
    } finally {
      jest.useRealTimers()
    }
  })

  it('desligado ou tirado do ar com a tela aberta: fecha', async () => {
    const { view, onBack } = await show()
    await act(async () => installed([]))
    expect(onBack).toHaveBeenCalledTimes(1)
    expect(view.queryByTestId('webview')).toBeNull()
  })

  it('denunciar manda o motivo escolhido', async () => {
    jest.mocked(review.reportPlugin).mockResolvedValue(undefined)
    const { view } = await show()
    await fireEvent.press(view.getByLabelText('Denunciar plugin'))
    await fireEvent.press(view.getByLabelText('Tem conteúdo ofensivo'))
    await fireEvent.changeText(view.getByLabelText('Detalhes (se quiser)'), 'olha isso')
    await fireEvent.press(view.getByLabelText('Denunciar'))
    await waitFor(() => expect(review.reportPlugin).toHaveBeenCalledWith('a', 'ofensivo', 'olha isso'))
    await waitFor(() => expect(view.queryByText('Denunciar Placar')).toBeNull())
  })
})
