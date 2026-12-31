import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AnnouncementHost } from '../../announcements/components/AnnouncementHost'
import { useAuthStore, type User } from '../../auth/store/authStore'
import type { PhoneAccess } from '../lib/phoneActivity'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

let mockAccess: PhoneAccess | null = null
const mockSeen: string[] = []
const mockPush = jest.fn()
jest.mock('../../auth/lib/secureTokens')
jest.mock('../lib/phoneActivityNative', () => ({ phoneActivityPort: () => mockAccess && { access: () => mockAccess }, openPhoneAccess: jest.fn() }))
jest.mock('../../../shared/lib/savedJson', () => ({ readSavedJson: () => null, writeSavedJson: jest.fn() }))
jest.mock('../../announcements/lib/seenAnnouncements', () => ({
  readSeenAnnouncements: async () => [...mockSeen],
  markAnnouncementSeen: async (id: string) => void mockSeen.push(id)
}))
jest.mock('../../announcements/api/avisos', () => ({ ...jest.requireActual('../../announcements/api/avisos'), fetchAvisos: async () => ({ announcements: [], can_manage: false }) }))
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const ASK = 'Mostre o que você joga e ouve no celular'
const ALREADY = 'Esta conta já mostra o que você joga ou ouve neste celular'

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
  mockPush.mockClear()
  usePhoneActivityPrefsStore.setState(usePhoneActivityPrefsStore.getInitialState(), true)
})

describe('convite da atividade no celular', () => {
  it('leva à tela Atividade e não volta para a mesma conta', async () => {
    const view = await openAs('u1')
    expect(screen.getByText(ASK)).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Ver como liberar')))
    expect(mockPush).toHaveBeenCalledWith('/configuracoes/activity')
    expect(mockSeen).toEqual(['atividade-no-celular:u1'])
    await view.unmount()
    await openAs('u1')
    expect(screen.queryByText(ASK)).toBeNull()
  })

  it('dispensar também vale como visto', async () => {
    await openAs('u1')
    await act(async () => fireEvent.press(screen.getByText('Agora não')))
    expect(screen.queryByText(ASK)).toBeNull()
    expect(mockSeen).toEqual(['atividade-no-celular:u1'])
  })

  it('outra conta num celular já liberado é avisada de que já aparece', async () => {
    mockSeen.push('atividade-no-celular:u1')
    mockAccess = { games: true, music: false }
    await openAs('u2')
    expect(screen.getByText(ALREADY)).toBeOnTheScreen()
    await act(async () => fireEvent.press(screen.getByText('Entendi')))
    expect(mockSeen).toContain('atividade-no-celular:u2')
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
