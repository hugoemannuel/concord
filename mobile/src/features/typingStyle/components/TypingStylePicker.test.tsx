import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { ApiError } from '../../../shared/api/client'
import { fetchTypingStyle, saveTypingStyle, type TypingStyleSettings } from '../api/typingStyle'
import { TypingStylePicker } from './TypingStylePicker'

jest.mock('../api/typingStyle', () => ({ fetchTypingStyle: jest.fn(), saveTypingStyle: jest.fn() }))

const settings: TypingStyleSettings = {
  animation: 'pontinhos',
  phrase_id: '',
  text: '',
  animations: ['pontinhos', 'cafe'],
  phrases: [{ id: 'textao', text: 'tá escrevendo um textão' }],
  max_text: 40
}

describe('TypingStylePicker', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(fetchTypingStyle).mockResolvedValue(settings)
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'u1', username: 'ana', display_name: 'Ana' } as never })
  })

  it('escolhe animação e frase pronta, com prévia, e salva', async () => {
    jest.mocked(saveTypingStyle).mockResolvedValue({ ...settings, animation: 'cafe', phrase_id: 'textao' })
    await render(<TypingStylePicker />)
    await screen.findByText('Ana está digitando…')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    await fireEvent.press(screen.getByRole('radio', { name: 'Café' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'tá escrevendo um textão' }))
    expect(screen.getByText(/^Ana .*tá escrevendo um textão…/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(saveTypingStyle).toHaveBeenCalledWith({ animation: 'cafe', phrase_id: 'textao', text: '' }))
  })

  it('escreve a própria frase; a recusa do servidor aparece com o motivo', async () => {
    jest.mocked(saveTypingStyle).mockRejectedValue(new ApiError(400, 'a frase não pode ter link'))
    await render(<TypingStylePicker />)
    await fireEvent.press(await screen.findByRole('radio', { name: 'Escrever a minha' }))
    await fireEvent.changeText(screen.getByLabelText('Sua frase'), 'golpe.com')
    expect(screen.getByText('9/40')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(await screen.findByText('Não deu para salvar: a frase não pode ter link')).toBeOnTheScreen()
  })

  it('servidor sem a rota: a seção não aparece', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.mocked(fetchTypingStyle).mockRejectedValue(new ApiError(404, 'not found'))
    await render(<TypingStylePicker />)
    await waitFor(() => expect(fetchTypingStyle).toHaveBeenCalled())
    expect(screen.queryByText('Quando você digita')).toBeNull()
  })
})
