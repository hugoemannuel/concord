import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import type { Poll } from '../api/messages'
import { PollCard } from './PollCard'

const poll = (over: Partial<Poll> = {}): Poll => ({
  question: 'Jantar?',
  answers: [
    { answer_id: 1, text: 'Pizza', emoji: '🍕', count: 2, me_voted: false },
    { answer_id: 2, text: 'Sushi', count: 1, me_voted: false }
  ],
  allow_multiselect: false,
  expires_at: new Date(Date.now() + 3 * 3_600_000).toISOString(),
  total_voters: 3,
  ...over
})

describe('PollCard', () => {
  it('escolhe uma resposta e vota', async () => {
    const onVote = jest.fn().mockResolvedValue(undefined)
    await render(<PollCard poll={poll()} canEnd={false} onVote={onVote} onEnd={jest.fn()} />)
    expect(screen.getByText('Selecione uma resposta')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Sushi' }))
    expect(screen.getByRole('radio', { name: 'Sushi' })).toBeChecked()
    await fireEvent.press(screen.getByRole('button', { name: 'Votar' }))
    expect(onVote).toHaveBeenCalledWith([2])
  })

  it('já votei: mostra as % e o meu voto; dá para remover o voto', async () => {
    const onVote = jest.fn().mockResolvedValue(undefined)
    const voted = poll({ answers: [{ answer_id: 1, text: 'Pizza', count: 2, me_voted: false }, { answer_id: 2, text: 'Sushi', count: 1, me_voted: true }] })
    await render(<PollCard poll={voted} canEnd={false} onVote={onVote} onEnd={jest.fn()} />)
    expect(screen.getByLabelText('Sushi: 33%, 1 voto, seu voto')).toBeOnTheScreen()
    expect(screen.getByText('3 votos · Faltam 3 h')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Remover voto'))
    expect(onVote).toHaveBeenCalledWith([])
  })

  it('espiar o resultado sem votar, e voltar', async () => {
    await render(<PollCard poll={poll()} canEnd={false} onVote={jest.fn()} onEnd={jest.fn()} />)
    await fireEvent.press(screen.getByText('Mostrar resultados'))
    expect(screen.getByLabelText('Pizza: 67%, 2 votos')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Voltar a votar'))
    expect(screen.getByRole('radio', { name: 'Pizza' })).toBeOnTheScreen()
  })

  it('autor encerra; encerrada não deixa votar; falha avisa', async () => {
    const onEnd = jest.fn().mockRejectedValue(new Error('x'))
    const view = await render(<PollCard poll={poll({ allow_multiselect: true })} canEnd onVote={jest.fn()} onEnd={onEnd} />)
    expect(screen.getByRole('checkbox', { name: 'Pizza' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Encerrar enquete'))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Falha ao encerrar a enquete.'))
    await view.rerender(<PollCard poll={poll({ ended_at: new Date().toISOString() })} canEnd onVote={jest.fn()} onEnd={onEnd} />)
    expect(screen.getByText('Enquete encerrada')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Votar' })).toBeNull()
    expect(screen.queryByText('Encerrar enquete')).toBeNull()
  })
})
