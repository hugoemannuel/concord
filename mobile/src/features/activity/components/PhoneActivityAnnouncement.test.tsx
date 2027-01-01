import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AnnouncementHost } from '../../announcements/components/AnnouncementHost'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { PhoneAccess } from '../lib/phoneActivity'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

let mockAccess: PhoneAccess | null = null
const mockSeen: string[] = []
const mockPush = jest.fn()
jest.mock('../../auth/lib/secureTokens')
jest.mock('../lib/phoneActivityNative', () => ({ phoneActivityPort: () => mockAccess && { access: () => mockAccess }, openPhoneAccess: jest.fn() }))
const mockSaved = new Map<string, unknown>()
jest.mock('../../../shared/lib/savedJson', () => ({ readSavedJson: (key: string) => mockSaved.get(key) ?? null, writeSavedJson: (key: string, value: unknown) => mockSaved.set(key, value) }))
jest.mock('../../announcements/lib/seenAnnouncements', () => ({
  readSeenAnnouncements: async () => [...mockSeen],
  markAnnouncementSeen: async (id: string) => void mockSeen.push(id)
}))
jest.mock('../../announcements/api/avisos', () => ({ ...jest.requireActual('../../announcements/api/avisos'), fetchAvisos: async () => ({ announcements: [], can_manage: false }) }))
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const ASK = 'Mostre o que você joga e ouve no celular'
const ALREADY = 'Esta conta vai mostrar o que você joga ou ouve neste celular'

const told = () => usePhoneActivityPrefsStore.getState().prefs.told

async function openAs(id: string) {
  useAuthStore.setState({ status: 'signedIn', user: { id, username: id, display_name: id, email: 'a@b.co' } as User })
  usePhoneActivityPrefsStore.getState().use(id)
  const view = await render(<AnnouncementHost />)
  await act(async () => {})
  return view
}

beforeEach(() => {
  mockAccess = { games: false, music: false }
  mockSeen.length = 0
  mockSaved.clear()
  mockPush.mockClear()
  usePhoneActivityPrefsStore.setState(usePhoneActivityPrefsStore.getInitialState(), true)
})

describe('convite da atividade no celular', () => {
  it('leva à tela Atividade, vale como resposta e não volta para a mesma conta', async () => {
    const view = await openAs('u1')
    expect(screen.getByText(ASK)).toBeOnTheScreen()
    expect(told()).toBe(false)
    await act(async () => fireEvent.press(screen.getByText('Ver como liberar')))
    expect(mockPush).toHaveBeenCalledWith('/configuracoes/activity')
    expect(told()).toBe(true)
    await view.unmount()
    usePhoneActivityPrefsStore.getState().use(null)
    await openAs('u1')
    expect(screen.queryByText(ASK)).toBeNull()
  })

  it('dispensar também é resposta', async () => {
    await openAs('u1')
    await act(async () => fireEvent.press(screen.getByText('Agora não')))
    expect(screen.queryByText(ASK)).toBeNull()
    expect(told()).toBe(true)
  })

  it('outra conta num celular já liberado é avisada antes, mesmo que a primeira já tenha visto', async () => {
    const view = await openAs('u1')
    await act(async () => fireEvent.press(screen.getByText('Agora não')))
    await view.unmount()
    mockAccess = { games: true, music: false }
    await openAs('u2')
    expect(screen.getByText(ALREADY)).toBeOnTheScreen()
    expect(told()).toBe(false)
    await act(async () => fireEvent.press(screen.getByText('Entendi')))
    expect(told()).toBe(true)
  })

  it('com outra coisa na frente, espera a vez sem valer como resposta', async () => {
    useAppUpdateStore.setState({ status: 'downloading' })
    await openAs('u1')
    expect(screen.queryByText(ASK)).toBeNull()
    expect(told()).toBe(false)
    await act(async () => useAppUpdateStore.setState({ status: 'idle' }))
    expect(screen.getByText(ASK)).toBeOnTheScreen()
  })

  it('quem desligou os dois, ou tem um APK sem o módulo, não é incomodado', async () => {
    usePhoneActivityPrefsStore.getState().use('u1')
    usePhoneActivityPrefsStore.getState().set({ games: false, music: false })
    const view = await openAs('u1')
    expect(screen.queryByText(ASK)).toBeNull()
    await view.unmount()
    mockAccess = null
    await openAs('u3')
    expect(screen.queryByText(ASK)).toBeNull()
  })
})
