import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { TYPING_ANIMATIONS } from '../lib/typingAnimations'
import { CUSTOM_PHRASE } from '../lib/typingStyleDraft'
import TypingAnimation from './TypingAnimation'
import TypingLine from './TypingLine'
import { TypingStyleForm, type TypingStyleFormProps } from './TypingStylePicker'

describe('TypingAnimation', () => {
  it('cada animação do catálogo tem o seu desenho, escondido do leitor de tela', () => {
    const drawings = TYPING_ANIMATIONS.map((a) => renderToStaticMarkup(<TypingAnimation id={a.id} />))
    expect(new Set(drawings).size).toBe(TYPING_ANIMATIONS.length)
    for (const html of drawings) {
      expect(html).toContain('aria-hidden="true"')
      expect(html).toContain('typing-anim')
    }
  })

  it('id desconhecido desenha os pontinhos', () => {
    expect(renderToStaticMarkup(<TypingAnimation id="do-futuro" />)).toContain('typing-art-pontinhos')
  })
})

describe('TypingLine', () => {
  it('o nome vem antes, em negrito, e a frase fica isolada', () => {
    const html = renderToStaticMarkup(<TypingLine names={['Ana']} style={{ animation: 'cafe', phrase: 'já vai' }} />)
    expect(html).toContain('typing-art-cafe')
    expect(html).toMatch(/<strong[^>]*>Ana<\/strong>.*<bdi>já vai…<\/bdi>/)
  })

  it('com duas pessoas é o texto comum com os pontinhos', () => {
    const html = renderToStaticMarkup(<TypingLine names={['Ana', 'Bia']} />)
    expect(html).toContain('typing-art-pontinhos')
    expect(html).toContain('estão digitando…')
  })

  it('ninguém digitando não desenha nada', () => {
    expect(renderToStaticMarkup(<TypingLine names={[]} />)).toBe('')
  })
})

describe('TypingStyleForm', () => {
  const props: TypingStyleFormProps = {
    name: 'Ana',
    phrases: [{ id: 'textao', text: 'tá escrevendo um textão' }],
    maxText: 40,
    draft: { animation: 'foguete', choice: 'textao', text: '' },
    dirty: false,
    saving: false,
    error: null,
    onChange: vi.fn(),
    onSave: vi.fn()
  }
  const render = (over: Partial<TypingStyleFormProps> = {}): string =>
    renderToStaticMarkup(<TypingStyleForm {...props} {...over} />)

  it('marca a escolha e mostra a prévia com o nome', () => {
    const html = render()
    expect(html).toMatch(/aria-pressed="true"[^>]*>(?:(?!<\/button>).)*Foguete/)
    expect(html).toMatch(/<strong[^>]*>Ana<\/strong>.*<bdi>tá escrevendo um textão…<\/bdi>/)
    expect(html).not.toContain('Sua frase')
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Salvar/)
  })

  it('escrever a própria frase abre o campo, com limite, contador e o motivo da recusa', () => {
    const html = render({
      draft: { animation: 'onda', choice: CUSTOM_PHRASE, text: 'golpe.com' },
      dirty: true,
      error: 'a frase não pode ter link'
    })
    expect(html).toContain('Sua frase')
    expect(html).toContain('maxLength="40"')
    expect(html).toContain('9/40')
    expect(html).toContain('a frase não pode ter link')
    expect(html).not.toMatch(/disabled=""[^>]*>(?:(?!<\/button>).)*Salvar/)
  })
})
