import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { ReportSheet } from './ReportSheet'

const mockCreateReport = jest.fn()
const mockToast = jest.fn()

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 })
}))
jest.mock('../api/reports', () => ({
  createReport: (...a: unknown[]) => mockCreateReport(...a)
}))
jest.mock('../../../shared/store/toastStore', () => ({
  showToast: (...a: unknown[]) => mockToast(...a)
}))

const msgInServer = {
  kind: 'message' as const,
  messageId: 'm1',
  authorId: 'u2',
  authorName: 'Bia',
  preview: 'Mensagem suspeita',
  serverId: 's1'
}

const msgInDm = {
  kind: 'message' as const,
  messageId: 'm2',
  authorId: 'u2',
  authorName: 'Bia',
  preview: 'DM abusiva'
}

describe('ReportSheet', () => {
  beforeEach(() => jest.clearAllMocks())

  it('mensagem em servidor mostra os dois destinos; DM fixa na administração da Salinha', async () => {
    await render(<ReportSheet target={msgInServer} onClose={jest.fn()} />)
    expect(screen.getByText('Denunciar mensagem')).toBeOnTheScreen()
    expect(screen.getByRole('radio', { name: /Administradores do servidor/ })).toHaveProp('accessibilityState', { checked: true })
    expect(screen.getByRole('radio', { name: /Administração da Salinha/ })).toHaveProp('accessibilityState', { checked: false })

    await render(<ReportSheet target={msgInDm} onClose={jest.fn()} />)
    expect(screen.getByText('Esta denúncia será enviada para a administração da Salinha.')).toBeOnTheScreen()
    expect(screen.queryByRole('radio', { name: /Administradores do servidor/ })).toBeNull()
  })

  it('categoria "Outro motivo" exige detalhes antes de enviar', async () => {
    await render(<ReportSheet target={msgInServer} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Outro motivo' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }))
    expect(await screen.findByText('Explique o motivo da denúncia')).toBeOnTheScreen()
    expect(mockCreateReport).not.toHaveBeenCalled()
  })

  it('permite trocar destino e enviar denúncia com sucesso fechando a folha', async () => {
    mockCreateReport.mockResolvedValueOnce({ id: 'r1' })
    const onClose = jest.fn()
    await render(<ReportSheet target={msgInServer} onClose={onClose} />)

    await fireEvent.press(screen.getByRole('radio', { name: /Administração da Salinha/ }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Spam, golpe ou link suspeito' }))
    await fireEvent.changeText(screen.getByPlaceholderText('Explique o que aconteceu (opcional)'), 'Link malicioso')
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }))

    await waitFor(() =>
      expect(mockCreateReport).toHaveBeenCalledWith(
        expect.objectContaining({
          target_type: 'message',
          destination: 'salinha',
          category: 'spam_scam',
          details: 'Link malicioso',
          message_id: 'm1',
          server_id: 's1'
        })
      )
    )
    expect(onClose).toHaveBeenCalled()
  })

  it('exibe erro amigável quando already_reported e permite cancelar perfil', async () => {
    mockCreateReport.mockRejectedValueOnce(new ApiError(409, 'dup', 'already_reported'))
    const onClose = jest.fn()
    await render(
      <ReportSheet
        target={{ kind: 'profile', userId: 'u2', displayName: 'Bia', username: 'bia' }}
        onClose={onClose}
      />
    )
    expect(screen.getByText('Denunciar perfil')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar denúncia' }))
    expect(await screen.findByText(/Você já enviou uma denúncia/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })
})
