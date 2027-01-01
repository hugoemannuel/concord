import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { createProposal, updateProposal, uploadProposalImage } from '../api/proposals'
import { pickImages } from '../lib/pickImages'
import { proposalFixture } from '../lib/proposalFixture'
import { useProposalStore } from '../store/proposalStore'
import { ProposalFormScreen } from './ProposalFormScreen'

jest.mock('expo-secure-store')
jest.mock('expo-router', () => ({ useIsFocused: () => true }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/proposals')
jest.mock('../lib/pickImages')

const onClose = jest.fn()
const card = proposalFixture({ id: 'p1', title: 'Modo claro', description: 'No sol' })
const press = (name: string) => act(async () => fireEvent.press(screen.getByRole('button', { name })))
const type = (label: string, text: string) => act(async () => fireEvent.changeText(screen.getByLabelText(label), text))

beforeEach(() => {
  jest.clearAllMocks()
  useProposalStore.getState().reset()
  useToastStore.setState(useToastStore.getInitialState(), true)
})

describe('ProposalFormScreen', () => {
  it('cria com o título de 3 letras ou mais e a imagem que terminou de subir', async () => {
    jest.mocked(createProposal).mockResolvedValue(card)
    jest.mocked(pickImages).mockResolvedValue([{ uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png', size: 10 }])
    jest.mocked(uploadProposalImage).mockResolvedValue({ id: 'i1', url: '/api/proposal-media/i1', content_type: 'image/png' })
    await render(<ProposalFormScreen onClose={onClose} />)
    await type('Título', 'Oi')
    expect(screen.getByRole('button', { name: 'Criar proposta' })).toBeDisabled()
    await type('Título', ' Modo claro ')
    await press('Adicionar imagem')
    await press('Criar proposta')
    expect(createProposal).toHaveBeenCalledWith('Modo claro', '', ['i1'])
    expect(useToastStore.getState().current?.text).toBe('Proposta criada! A votação dura 7 dias.')
    expect(onClose).toHaveBeenCalled()
  })

  it('edita a proposta que veio no link', async () => {
    useProposalStore.setState({ proposals: [card], loaded: true })
    jest.mocked(updateProposal).mockResolvedValue(card)
    await render(<ProposalFormScreen proposalId="p1" onClose={onClose} />)
    await type('Descrição (opcional)', 'No sol forte')
    await press('Salvar')
    expect(updateProposal).toHaveBeenCalledWith('p1', 'Modo claro', 'No sol forte', card.images.map((i) => i.id))
  })

  it('não salvou: avisa e fica na tela com o que foi escrito', async () => {
    jest.mocked(createProposal).mockRejectedValue(new ApiError(500, 'Request failed'))
    await render(<ProposalFormScreen onClose={onClose} />)
    await type('Título', 'Modo claro')
    await press('Criar proposta')
    expect(useToastStore.getState().current?.text).toBe('Não foi possível criar a proposta.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('voltar com algo escrito pergunta antes; sem nada, sai direto', async () => {
    await render(<ProposalFormScreen onClose={onClose} />)
    await type('Título', 'Modo')
    await press('Voltar')
    expect(onClose).not.toHaveBeenCalled()
    await press('Cancelar')
    await type('Título', '')
    await press('Voltar')
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
