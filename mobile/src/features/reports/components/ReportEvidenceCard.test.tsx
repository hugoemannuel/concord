import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import type { ReportItem } from '../api/reports'
import { ReportEvidenceCard } from './ReportEvidenceCard'

jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))

const sensitiveProfileReport: ReportItem = {
  id: 'r1',
  target_type: 'profile',
  destination: 'server',
  status: 'open',
  category: 'explicit_avatar',
  details: 'Avatar explícito e link golpe',
  reporter_id: 'u1',
  reporter_name: 'Ana',
  server_name: 'Sala',
  created_at: '2026-12-14T12:00:00Z',
  resolution_note: '',
  evidence_snapshot: {
    profile: {
      user_id: 'u2',
      username: 'infrator',
      display_name: 'Infrator',
      avatar_url: '/api/profile-media/av1',
      bio: 'Veja https://phishing.example.com/bio',
      typing_text: 'frase ruim',
      links: ['https://phishing.example.com/perfil']
    }
  }
}

const msgReport: ReportItem = {
  id: 'r2',
  target_type: 'message',
  destination: 'server',
  status: 'open',
  category: 'harassment',
  details: 'Ofensa no canal',
  reporter_id: 'u1',
  reporter_name: 'Ana',
  channel_id: 'c1',
  message_id: 'm1',
  created_at: '2026-12-14T12:05:00Z',
  resolution_note: '',
  evidence_snapshot: {
    message: {
      content: 'Mensagem ofensiva',
      author_id: 'u2',
      author_name: 'Bia',
      author_username: 'bia',
      channel_name: 'geral',
      created_at: '2026-12-14T12:04:00Z',
      attachments: [{ id: 'a1', kind: 'image', content_type: 'image/png', filename: 'foto.png', size_bytes: 120 }]
    }
  }
}

describe('ReportEvidenceCard', () => {
  it('denúncia de servidor: mostra o motivo e os detalhes, sem quebrar', async () => {
    const report: ReportItem = {
      ...msgReport,
      target_type: 'server',
      destination: 'salinha',
      category: 'server_banner',
      details: 'A capa é ofensiva',
      evidence_snapshot: { server: { server_id: 's1', name: 'Clube', banner_url: '/api/server-profile-images/capa' } }
    }
    await render(<ReportEvidenceCard report={report} onResolve={jest.fn()} />)
    expect(screen.getByText('Capa inapropriada')).toBeOnTheScreen()
    expect(screen.getByText('A capa é ofensiva')).toBeOnTheScreen()
  })

  beforeEach(() => jest.clearAllMocks())

  it('oculta imagem sensível com blur, permite revelar/ocultar e copiar links com segurança', async () => {
    const onResolve = jest.fn().mockResolvedValue(undefined)
    await render(<ReportEvidenceCard report={sensitiveProfileReport} onResolve={onResolve} />)

    expect(screen.getByText('Avatar ou banner explícito / gore')).toBeOnTheScreen()
    expect(screen.getByText('Quando digita: frase ruim')).toBeOnTheScreen()
    expect(screen.getByText('Conteúdo sensível ocultado')).toBeOnTheScreen()
    expect(screen.getByLabelText('Avatar denunciado')).toHaveProp('blurRadius', 18)

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar imagem' }))
    expect(screen.queryByText('Conteúdo sensível ocultado')).toBeNull()
    expect(screen.getByLabelText('Avatar denunciado')).toHaveProp('blurRadius', 0)

    await fireEvent.press(screen.getByRole('button', { name: 'Ocultar imagem' }))
    expect(screen.getByText('Conteúdo sensível ocultado')).toBeOnTheScreen()

    expect(screen.getByText('https://phishing.example.com/perfil')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar link' }))
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith('https://phishing.example.com/perfil'))

    await fireEvent.changeText(screen.getByPlaceholderText('Nota da resolução (opcional)'), 'Resolvido')
    await fireEvent.press(screen.getByRole('button', { name: 'Resolver' }))
    expect(onResolve).toHaveBeenCalledWith('resolved', 'Resolvido')
  })

  it('mostra evidência de mensagem, anexos e botão Excluir mensagem quando aberto', async () => {
    const onDeleteMessage = jest.fn()
    const onResolve = jest.fn().mockResolvedValue(undefined)
    await render(<ReportEvidenceCard report={msgReport} onResolve={onResolve} onDeleteMessage={onDeleteMessage} />)
    expect(screen.getByText('#geral')).toBeOnTheScreen()
    expect(screen.getByText('Mensagem ofensiva')).toBeOnTheScreen()
    expect(screen.getByText('foto.png (image)')).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: 'Excluir mensagem' }))
    expect(onDeleteMessage).toHaveBeenCalled()

    await fireEvent.press(screen.getByRole('button', { name: 'Arquivar' }))
    expect(onResolve).toHaveBeenCalledWith('dismissed', '')

    await render(
      <ReportEvidenceCard
        report={{ ...msgReport, status: 'resolved', resolution_note: 'Tratado', resolver_name: 'Admin' }}
        onResolve={jest.fn()}
      />
    )
    expect(screen.getByText('Nota: Tratado (Admin)')).toBeOnTheScreen()
  })
})
