import { fireEvent, render, screen } from '@testing-library/react-native'
import { openBrowserAsync } from 'expo-web-browser'
import { StyleSheet, Text } from 'react-native'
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
    const open = jest.mocked(openBrowserAsync)
    await render(<RichMessageText message={msg('olha https://exemplo.com.br/x.')} />)
    await fireEvent.press(screen.getByRole('link'))
    expect(open).toHaveBeenCalledWith('https://exemplo.com.br/x', expect.anything())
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

  it('número comprido da lista fica numa linha só, à direita, e os itens começam na mesma coluna', async () => {
    await render(<RichMessageText message={msg('99. noventa e nove\n100. cem\n101. cento e um')} />)
    const styles = ['99.', '100.', '101.'].map((n) => {
      const marker = screen.getByText(n)
      expect(marker.props.numberOfLines).toBe(1)
      return StyleSheet.flatten(marker.props.style)
    })
    for (const style of styles) {
      expect(style).toMatchObject({ textAlign: 'right', flexShrink: 0 })
      expect(style.width).toBeUndefined()
      expect(style.minWidth).toBe(styles[0].minWidth)
    }
    expect(styles[0].minWidth).toBeGreaterThan(24)
  })

  it('código logo depois do marcador vira bloco, sem os ``` na tela', async () => {
    await render(<RichMessageText message={msg('1. ```js\nconst a = 1\n```\n2. fim')} />)
    expect(screen.getByText('const a = 1')).toBeOnTheScreen()
    expect(screen.getByLabelText('Copiar código')).toBeOnTheScreen()
    expect(screen.getByText('2.')).toBeOnTheScreen()
    expect(screen.queryByText(/```/)).toBeNull()
  })

  it('citação com várias linhas e lista aninhada dentro dela', async () => {
    await render(<RichMessageText message={msg('> linha um\n> \n> linha três\n> - a\n>   - b\nfora')} />)
    expect(screen.getByText('linha um\n\nlinha três')).toBeOnTheScreen()
    expect(screen.getByText('•')).toBeOnTheScreen()
    expect(screen.getByText('◦')).toBeOnTheScreen()
    expect(screen.getByText('fora')).toBeOnTheScreen()
  })

  it('tocar na menção abre a pessoa e no #canal abre o canal; @all e canal que não existe não abrem nada', async () => {
    const openMention = jest.fn()
    const openChannel = jest.fn()
    const geral = { id: 'c1', name: 'geral' }
    const info = { labels: { ana: 'Ana Paula' }, roleColors: {}, mentionsMe: () => false, channels: [geral], openMention, openChannel }
    await render(
      <MessageTextContext.Provider value={info}>
        <RichMessageText message={msg('oi @ana, vai no #geral ou #nada @all', { mention_everyone: 'all' })} labels={info.labels} />
      </MessageTextContext.Provider>
    )
    await fireEvent.press(screen.getByRole('button', { name: 'Ver perfil de @Ana Paula' }))
    expect(openMention).toHaveBeenCalledWith('ana')
    await fireEvent.press(screen.getByRole('link', { name: 'Abrir #geral' }))
    expect(openChannel).toHaveBeenCalledWith(geral)
    expect(screen.queryByLabelText('Abrir #nada')).toBeNull()
    expect(screen.queryByLabelText('Ver perfil de @all')).toBeNull()
  })
})
