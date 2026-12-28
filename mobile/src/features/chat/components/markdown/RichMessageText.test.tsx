import { fireEvent, render, screen } from '@testing-library/react-native'
import { Linking, Text } from 'react-native'
import { MessageTextContext } from './messageTextContext'
import { RichMessageText } from './RichMessageText'

jest.mock('../../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const msg = (content: string, extra = {}) => ({ content, ...extra })

describe('RichMessageText', () => {
  it('negrito, itálico e código inline no mesmo parágrafo', async () => {
    await render(<RichMessageText message={msg('**forte** e *leve* com `x = 1`')} />)
    expect(screen.getByText('forte')).toHaveStyle({ fontWeight: '700' })
    expect(screen.getByText('leve')).toHaveStyle({ fontStyle: 'italic' })
    expect(screen.getByText('x = 1')).toBeOnTheScreen()
  })

  it('link abre no navegador', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    await render(<RichMessageText message={msg('olha https://exemplo.com.br/x.')} />)
    await fireEvent.press(screen.getByRole('link'))
    expect(open).toHaveBeenCalledWith('https://exemplo.com.br/x')
  })

  it('menção mostra o nome da pessoa; @all só vira chip liberado pelo servidor', async () => {
    await render(<RichMessageText message={msg('oi @ana e @all', { mention_everyone: 'all' })} labels={{ ana: 'Ana Paula' }} />)
    expect(screen.getByText('@Ana Paula')).toBeOnTheScreen()
    expect(screen.getByText('@all')).toBeOnTheScreen()
  })

  it('spoiler fica escondido até tocar', async () => {
    await render(<RichMessageText message={msg('final: ||ele morre||')} />)
    const spoiler = screen.getByLabelText('Spoiler, toque para mostrar')
    await fireEvent.press(spoiler)
    expect(screen.queryByLabelText('Spoiler, toque para mostrar')).toBeNull()
    expect(screen.getByText('ele morre')).toBeOnTheScreen()
  })

  it('bloco de código, citação, lista e título', async () => {
    await render(<RichMessageText message={msg('# Título\n> citado\n- um\n- dois\n```\nconst a = 1\n```')} />)
    expect(screen.getByRole('header')).toHaveTextContent('Título')
    expect(screen.getByText('citado')).toBeOnTheScreen()
    expect(screen.getByText('dois')).toBeOnTheScreen()
    expect(screen.getByText('const a = 1')).toBeOnTheScreen()
  })

  it('no servidor que escolheu a cor do texto, a mensagem usa ela', async () => {
    const info = { labels: {}, roleColors: {}, mentionsMe: () => false, ink: { color: '#ffd0a0' } }
    await render(<RichMessageText message={msg('oi')} />, { wrapper: ({ children }) => <MessageTextContext.Provider value={info}>{children}</MessageTextContext.Provider> })
    expect(screen.getByText('oi')).toHaveStyle({ color: '#ffd0a0' })
  })

  it('(editada) vai no fim do texto', async () => {
    await render(<RichMessageText message={msg('oi')} suffix={<Text> (editada)</Text>} />)
    expect(screen.getByText('oi', { exact: false })).toHaveTextContent('oi (editada)')
  })
})
