import * as Notifications from 'expo-notifications'
import { AppState } from 'react-native'
import { expoPlatform, foregroundBehavior, onNotificationTap, onQuickReply, presentInApp, silenceForeground, takeLaunchTap } from './expoPush'

describe('expoPlatform.ensureChannel', () => {
  it('cria o canal das mensagens e o das chamadas, com importância alta', async () => {
    await expoPlatform.ensureChannel()
    const calls = jest.mocked(Notifications.setNotificationChannelAsync).mock.calls
    const ids = calls.map(([id]) => id)
    expect(ids).toEqual(expect.arrayContaining(['mensagens', 'chamadas']))
    expect(calls.every(([, channel]) => channel.importance === Notifications.AndroidImportance.HIGH)).toBe(true)
  })
})

describe('com o app aberto', () => {
  it('mostra o aviso local do próprio app (in_app) e silencia o resto (bug: silenciava tudo, nada aparecia com o app aberto)', () => {
    expect(foregroundBehavior({ type: 'dm', in_app: true })).toMatchObject({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true })
    expect(foregroundBehavior({ type: 'dm' })).toMatchObject({ shouldShowBanner: false, shouldPlaySound: false })
    expect(foregroundBehavior(undefined)).toMatchObject({ shouldShowBanner: false })
  })

  it('o handler registrado segue essa regra', async () => {
    silenceForeground()
    const handler = jest.mocked(Notifications.setNotificationHandler).mock.calls.at(-1)?.[0]
    const result = await handler?.handleNotification({ request: { content: { data: { in_app: true } } } } as never)
    expect(result).toMatchObject({ shouldShowBanner: true })
  })

  it('presentInApp mostra na hora, no canal das mensagens', async () => {
    await presentInApp({ title: 'Ana', body: 'oi', data: { type: 'dm', conversation_id: 'c1', in_app: true } })
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: { title: 'Ana', body: 'oi', data: { type: 'dm', conversation_id: 'c1', in_app: true }, categoryIdentifier: 'message_reply' },
      trigger: { channelId: 'mensagens' }
    })
  })
})

describe('resposta pela notificação', () => {
  const response = (actionIdentifier: string) => ({
    actionIdentifier,
    userText: 'oi',
    notification: { request: { identifier: 'n1', content: { data: { type: 'dm', conversation_id: 'c1' } } } }
  })
  const lastListener = () => jest.mocked(Notifications.addNotificationResponseReceivedListener).mock.calls.at(-1)?.[0] as (r: unknown) => void
  const setAppState = (state: string) => Object.defineProperty(AppState, 'currentState', { value: state, configurable: true, writable: true })

  it('ensureChannel registra a categoria do Responder e a tarefa em segundo plano', async () => {
    await expoPlatform.ensureChannel()
    expect(Notifications.setNotificationCategoryAsync).toHaveBeenCalledWith('message_reply', expect.any(Array))
    expect(Notifications.registerTaskAsync).toHaveBeenCalledWith('salinha-quick-reply')
  })

  it('falha ao registrar o Responder não derruba o push (canais criados, ensureChannel resolve)', async () => {
    jest.mocked(Notifications.setNotificationCategoryAsync).mockRejectedValueOnce(new Error('x'))
    jest.mocked(Notifications.registerTaskAsync).mockRejectedValueOnce(new Error('y'))
    await expect(expoPlatform.ensureChannel()).resolves.toBeUndefined()
  })

  it('a resposta que ficou como última não é tratada como toque que abriu o app', async () => {
    jest.mocked(Notifications.getLastNotificationResponseAsync).mockResolvedValueOnce(response('reply') as never)
    await expect(takeLaunchTap()).resolves.toBeUndefined()
    jest.mocked(Notifications.getLastNotificationResponseAsync).mockResolvedValueOnce(response('expo.modules.notifications.actions.DEFAULT') as never)
    await expect(takeLaunchTap()).resolves.toEqual({ type: 'dm', conversation_id: 'c1' })
  })

  it('o aviso do app aberto ganha o Responder só no que dá para responder', async () => {
    await presentInApp({ title: 'Ana', body: 'oi', data: { type: 'dm', conversation_id: 'c1', in_app: true } })
    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)?.[0].content).toMatchObject({ categoryIdentifier: 'message_reply' })
    await presentInApp({ title: 'Novo pedido', body: 'x', data: { type: 'friend_request', in_app: true } })
    expect(jest.mocked(Notifications.scheduleNotificationAsync).mock.calls.at(-1)?.[0].content).not.toHaveProperty('categoryIdentifier')
  })

  it('o toque comum não confunde com a resposta', () => {
    const cb = jest.fn()
    onNotificationTap(cb)
    lastListener()(response('reply'))
    expect(cb).not.toHaveBeenCalled()
    lastListener()(response('expo.modules.notifications.actions.DEFAULT'))
    expect(cb).toHaveBeenCalledWith({ type: 'dm', conversation_id: 'c1' })
  })

  it('a resposta com o app na frente vai para o envio; em segundo plano fica com a tarefa (senão sai duplicada)', () => {
    const cb = jest.fn()
    onQuickReply(cb)
    setAppState('background')
    lastListener()(response('reply'))
    expect(cb).not.toHaveBeenCalled()
    setAppState('active')
    lastListener()(response('reply'))
    expect(cb).toHaveBeenCalledWith({ identifier: 'n1', text: 'oi', data: { type: 'dm', conversation_id: 'c1' } })
    lastListener()(response('expo.modules.notifications.actions.DEFAULT'))
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
