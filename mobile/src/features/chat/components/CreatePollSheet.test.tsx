import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { CreatePollSheet } from './CreatePollSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('CreatePollSheet', () => {
  it('preenche pergunta, respostas (com emoji) e duração, e publica', async () => {
    const onCreate = jest.fn().mockResolvedValue(undefined)
    const onClose = jest.fn()
    await render(<CreatePollSheet onCreate={onCreate} onClose={onClose} />)
    expect(screen.getByRole('button', { name: 'Publicar' })).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Pergunta'), 'Jantar?')
    await fireEvent.changeText(screen.getByLabelText('Resposta 1'), 'Pizza')
    await fireEvent.press(screen.getByLabelText('Emoji ou imagem da resposta 1'))
    await fireEvent.press(screen.getByLabelText('🍕'))
    await fireEvent.changeText(screen.getByLabelText('Resposta 2'), 'Sushi')
    await fireEvent.press(screen.getByText('3 dias'))
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(onCreate).toHaveBeenCalledWith({ question: 'Jantar?', answers: [{ text: 'Pizza', emoji: '🍕' }, { text: 'Sushi' }], duration_hours: 72, allow_multiselect: false })
  })

  it('adicionar e remover respostas', async () => {
    await render(<CreatePollSheet onCreate={jest.fn()} onClose={jest.fn()} />)
    expect(screen.queryByLabelText('Remover resposta 1')).toBeNull()
    await fireEvent.press(screen.getByText('Adicionar outra resposta'))
    expect(screen.getByLabelText('Resposta 3')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Remover resposta 3'))
    expect(screen.queryByLabelText('Resposta 3')).toBeNull()
  })

  it('imagem por link no lugar do emoji; dá para tirar', async () => {
    const onCreate = jest.fn().mockResolvedValue(undefined)
    await render(<CreatePollSheet onCreate={onCreate} onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Pergunta'), 'Qual?')
    await fireEvent.changeText(screen.getByLabelText('Resposta 1'), 'Gato')
    await fireEvent.changeText(screen.getByLabelText('Resposta 2'), 'Cão')
    const link = async (answer: number, url: string) => {
      await fireEvent.press(screen.getByLabelText(`Emoji ou imagem da resposta ${answer}`))
      await fireEvent.changeText(screen.getByLabelText('ou link de uma imagem (https://…)'), url)
      await fireEvent.press(screen.getByRole('button', { name: 'Usar' }))
    }
    await link(1, ' https://x.com/gato.png ')
    await link(2, 'https://x.com/cao.png')
    await fireEvent.press(screen.getByLabelText('Emoji ou imagem da resposta 2'))
    await fireEvent.press(screen.getByText('Remover emoji/imagem'))
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ answers: [{ text: 'Gato', image_url: 'https://x.com/gato.png' }, { text: 'Cão' }] })))
  })
})
