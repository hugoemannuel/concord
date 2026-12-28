import { fireEvent, render, screen } from '@testing-library/react-native'
import * as api from '../../api/envios/apoio'
import { ApoioTab } from './ApoioTab'

jest.mock('../../api/envios/apoio')

const person = (over: Partial<api.ApoioSupporter>): api.ApoioSupporter => ({
  user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: '', position: 1, total_cents: 9000, donations: 2, first_at: '2026-12-01T10:00:00Z', last_at: '2026-12-02T10:00:00Z', hidden: true, ...over
})

beforeEach(() => {
  jest.mocked(api.fetchApoioReport).mockResolvedValue({
    campaign: 'coracao-2026', ends_at: '2026-12-20T03:00:00Z', closed: false, closed_at: null, total_cents: 9700,
    supporters: [person({}), person({ user_id: 'u2', username: 'caio', display_name: '', position: 2, total_cents: 700, donations: 1, hidden: false })]
  })
})

const names = () => screen.getAllByText(/^(Bia|caio)$/).map((t) => t.props.children)

describe('ApoioTab', () => {
  it('o total, quem apoiou com o valor e quem está oculto; ordem e busca mexem na lista', async () => {
    await render(<ApoioTab />)
    expect(await screen.findByLabelText('Arrecadado, R$ 97,00')).toBeOnTheScreen()
    expect(screen.getByText('Oculto no top 10')).toBeOnTheScreen()
    expect(names()).toEqual(['Bia', 'caio'])

    await fireEvent.press(screen.getByRole('radio', { name: 'Posição (do menor para o maior)' }))
    expect(names()).toEqual(['caio', 'Bia'])
    await fireEvent.changeText(screen.getByLabelText('Buscar por nome ou usuário'), 'zzz')
    expect(screen.getByText('Ninguém encontrado.')).toBeOnTheScreen()
  })
})
