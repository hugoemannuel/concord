import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  call: {} as Record<string, unknown>,
  view: {} as Record<string, unknown>,
  game: null as { name: string } | null,
  noise: true,
  activity: { shared: null, local: null } as Record<string, unknown>,
  voiceMod: false,
  canLock: true
}))
const pick = vi.hoisted(
  () => (read: () => unknown) => ({
    use: (select: (s: unknown) => unknown) => select(read())
  })
)

vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))
vi.mock('../store/callStore', () => ({ useCallStore: pick(() => state.call).use }))
vi.mock('../store/noiseSuppressionStore', () => ({
  useNoiseSuppressionStore: pick(() => ({ enabled: state.noise })).use
}))
vi.mock('../store/voiceModStore', () => ({ useVoiceModStore: () => state.voiceMod }))
vi.mock('../lib/voiceModPresets', () => ({ isVoiceModActive: () => false }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: pick(() => ({ user: { id: 'me' } })).use
}))
vi.mock('../../activity/store/presenceActivityStore', () => ({ useActivity: () => state.game }))
vi.mock('../../activity/store/activityStore', () => ({
  useActivityStore: pick(() => state.activity).use
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: pick(() => ({ servers: [{ id: 's1', name: 'DEVS' }] })).use
}))
vi.mock('../hooks/useGroupCall', () => ({
  useCallGroup: () => (state.call.type === 'group' ? { conv: { id: 'g1' }, title: 'Turma' } : null)
}))
vi.mock('../hooks/useCallConnectionView', () => ({ useCallConnectionView: () => state.view }))
vi.mock('../hooks/useCallChannelName', () => ({
  useCallChannelName: (serverId: string | null) => (serverId ? 'Sala 1' : undefined)
}))
vi.mock('../hooks/useCanLockCall', () => ({
  useCanLockCall: () => state.canLock && state.call.type === 'channel' && state.call.status === 'active'
}))
vi.mock('../hooks/useSoundboardHotkeys', () => ({ useSoundboardHotkeys: () => {} }))
vi.mock('../../activity/lib/gameBroadcast', () => ({ canBroadcastGame: () => true }))
vi.mock('../../activity/components/GameBroadcastButton', () => ({ default: () => <u>transmitir</u> }))
vi.mock('../../activity/components/GameIcon', () => ({ default: () => null }))
vi.mock('../../levels/components/VoiceXPBar', () => ({
  default: ({ pauseReason }: { pauseReason: string | null }) => (
    <u data-xp-paused={pauseReason !== null} data-xp-reason={pauseReason ?? ''} />
  )
}))
vi.mock('./ConnectionQualityBars', () => ({ QualityBarsIcon: () => <u data-bars /> }))
vi.mock('./ConnectionStatsPopover', () => ({ default: () => null }))
vi.mock('./NoiseSuppressionPopover', () => ({ default: () => null }))
vi.mock('./SoundboardPopover', () => ({ default: () => null }))
vi.mock('./ActivityPickerPopover', () => ({ default: () => null }))
vi.mock('./LiveOptionsCard', () => ({ default: () => null }))
vi.mock('../lib/screenSourceSwitch', () => ({ switchScreenSource: vi.fn() }))

import { renderToStaticMarkup } from 'react-dom/server'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import VoiceConnectedPanel from './VoiceConnectedPanel'

/** No render de servidor o zustand devolve o estado inicial. */
const nicknames = (map: Record<string, string>): void => {
  useFriendNicknameStore.getInitialState().nicknames = map
}

const html = (): string => renderToStaticMarkup(<VoiceConnectedPanel />)
/** O botão com este aria-label (exato), inteiro. */
const button = (label: string): string =>
  html().match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? ''

const ok = { heading: 'Voz conectada', tone: 'ok', detail: null, offerRetry: false }

describe('VoiceConnectedPanel', () => {
  beforeEach(() => {
    state.call = {
      status: 'active',
      callId: 'c1',
      type: 'channel',
      channelId: 'ch1',
      serverId: 's1',
      participants: [{ id: 'ana', display_name: 'Ana Souza' }],
      muted: false,
      deafened: false,
      canStream: true,
      isScreenSharing: false,
      localCameraStream: null,
      locked: false,
      connectionQuality: { me: 'excellent' },
      qualityDetails: {}
    }
    state.view = ok
    state.game = null
    state.noise = true
    state.activity = { shared: null, local: null }
    state.voiceMod = false
    state.canLock = true
  })

  it('fora de chamada não aparece', () => {
    state.call.status = 'idle'
    expect(html()).toBe('')
  })

  it('canal de voz: canal e servidor, trancar, mesa de áudio e as barras de qualidade', () => {
    expect(button('Ir para o canal de voz: Sala 1 / DEVS')).not.toBe('')
    expect(button('Trancar sala')).not.toBe('')
    expect(button('Mesa de Áudio')).not.toContain('disabled')
    expect(html()).toContain('data-bars')
    expect(html()).toContain('data-xp-paused="false"')
  })

  it('chamada direta: o nome da pessoa, sem trancar nem mesa de áudio', () => {
    Object.assign(state.call, { type: 'dm', channelId: null, serverId: null })
    expect(button('Ir para a conversa: Ana Souza')).not.toBe('')
    expect(button('Trancar sala')).toBe('')
    expect(button('Mesa de Áudio')).toContain('disabled')
  })

  it('chamada em grupo: o nome do grupo, sem trancar e sem a mesa de áudio, que é de servidor', () => {
    Object.assign(state.call, { type: 'group', channelId: null, serverId: null })
    expect(button('Ir para a conversa: Turma')).not.toBe('')
    expect(button('Trancar sala')).toBe('')
    expect(button('Mesa de Áudio')).toBe('')
    expect(button('Ligar câmera')).not.toBe('')
  })

  it('o apelido que dei ao amigo vale na chamada direta, não na de canal', () => {
    nicknames({ ana: 'Prima' })
    expect(html()).not.toContain('Prima')
    Object.assign(state.call, { type: 'dm', channelId: null, serverId: null })
    expect(button('Ir para a conversa: Prima')).not.toBe('')
    nicknames({})
  })

  it('sem saber para onde ir, o nome não é botão', () => {
    Object.assign(state.call, { type: 'dm', channelId: null, serverId: null, participants: [] })
    expect(html()).toContain('title="Chamada"')
    expect(html()).not.toContain('Ir para a conversa')
  })

  it('chamando: título próprio, sem barras e com os botões travados', () => {
    state.call.status = 'outgoing'
    expect(html()).toContain('Chamando…')
    expect(html()).toContain('animate-pulse')
    expect(html()).not.toContain('data-bars')
    expect(button('Ligar câmera')).toContain('disabled')
    expect(button('Atividades')).toContain('disabled')
  })

  it('conexão com problema: o aviso e o tentar de novo', () => {
    state.view = { heading: 'Sem conexão', tone: 'error', detail: 'Caiu.', offerRetry: true }
    expect(html()).toContain('role="alert"')
    expect(html()).toContain('Caiu.')
    expect(html()).toContain('Tentar de novo')
    state.view = { heading: 'Conectando…', tone: 'pending', detail: 'Demorando.', offerRetry: false }
    expect(html()).toContain('role="status"')
    expect(html()).not.toContain('Tentar de novo')
  })

  it('câmera e tela ligadas mudam o rótulo; sem permissão, travam', () => {
    Object.assign(state.call, { localCameraStream: {}, isScreenSharing: true, canStream: false })
    expect(button('Desligar câmera')).not.toContain('disabled')
    const live = button('Opções da transmissão')
    expect(live).not.toContain('disabled')
    expect(live).toContain('aria-haspopup="dialog"')
    expect(live).toContain('aria-expanded="false"')
    Object.assign(state.call, { localCameraStream: null, isScreenSharing: false })
    expect(button('Ligar câmera')).toContain('Você não pode transmitir neste canal')
    expect(button('Compartilhar tela')).toContain('disabled')
  })

  it('sala trancada, ruído desligado, mudo, atividade e voz modificada', () => {
    Object.assign(state.call, { locked: true, muted: true })
    state.noise = false
    state.activity = { shared: {}, local: null }
    state.voiceMod = true
    expect(button('Destrancar sala')).not.toBe('')
    expect(button('Supressão de ruído')).toContain('desativada')
    expect(button('Atividades')).toContain('bg-brand/25')
    expect(html()).toContain('data-xp-paused="true"')
    expect(html()).toContain('data-xp-reason="muted"')
    expect(html()).toContain('bg-success-strong"')
  })

  it('sem permissão para trancar: ícone visível, desabilitado e com aviso no hover', () => {
    state.canLock = false
    const lockBtn = button('Trancar sala')
    expect(lockBtn).not.toBe('')
    expect(lockBtn).toContain('disabled')
    expect(lockBtn).toContain('title="Você não tem permissão para trancar ou destrancar esta sala"')
    expect(lockBtn).toContain('cursor-not-allowed')
    expect(lockBtn).not.toContain('cursor-pointer')
  })

  it('chamando, sozinho ou só com ensurdecido: XP pausado com o motivo certo', () => {
    state.call.status = 'outgoing'
    expect(html()).toContain('data-xp-reason="calling"')

    state.call.status = 'active'
    state.call.participants = []
    expect(html()).toContain('data-xp-reason="no_listeners"')

    state.call.participants = [{ id: 'ana', display_name: 'Ana Souza' }]
    state.call.voiceStates = { ana: { deafened: true } }
    expect(html()).toContain('data-xp-reason="no_listeners"')
  })

  it('jogando: o jogo no topo, com o botão de transmitir', () => {
    vi.stubGlobal('window', {})
    state.game = { name: 'Hades' }
    expect(html()).toContain('Hades')
    expect(html()).toContain('transmitir')
    vi.unstubAllGlobals()
  })
})
