import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ReplyReference from './ReplyReference'
import { textPreview } from '../lib/preview'
import { rolePaint } from '../../servers/lib/rolePaint'

const IMAGE_WITH_ICON = /<svg[^>]*aria-hidden="true"(?:(?!<\/svg>).)*<\/svg><span[^>]*>Imagem<\/span>/

describe('ReplyReference', () => {
  it('renderiza o nome do autor com a cor do cargo primário quando fornecida', () => {
    const html = renderToStaticMarkup(
      <ReplyReference
        authorName="Armando"
        authorPaint={rolePaint({ color: 0xe91e63 })}
        preview={textPreview('Olá mundo')}
        onJump={() => {}}
      />
    )
    expect(html).toContain('@Armando')
    expect(html).toContain('color:#e91e63')
  })

  it('usa cor padrão (text-secondary) quando o autor não tem cargo colorido', () => {
    const html = renderToStaticMarkup(
      <ReplyReference authorName="Armando" preview={textPreview('Olá mundo')} onJump={() => {}} />
    )
    expect(html).toContain('<span class="shrink-0 font-semibold text-secondary"><span>@Armando</span></span>')
  })

  it('cargo em degradê pinta o nome', () => {
    const paint = rolePaint({ color: 0xe91e63, color_style: 'gradient', color_secondary: 0x3366ff })
    const html = renderToStaticMarkup(
      <ReplyReference
        authorName="Armando"
        authorPaint={paint}
        preview={textPreview('Olá')}
        onJump={() => {}}
      />
    )
    expect(html).toMatch(/class="role-paint"[^>]*>@Armando/)
  })

  it('renderiza o avatar do autor na referência com foto ou inicial', () => {
    const htmlComFoto = renderToStaticMarkup(
      <ReplyReference
        authorName="Armando"
        authorAvatarUrl="https://example.com/avatar.png"
        preview={textPreview('Olá mundo')}
        onJump={() => {}}
      />
    )
    expect(htmlComFoto).toContain('https://example.com/avatar.png')

    const htmlSemFoto = renderToStaticMarkup(
      <ReplyReference authorName="Armando" preview={textPreview('Olá mundo')} onJump={() => {}} />
    )
    expect(htmlSemFoto).toContain('>A</div>')
  })

  it('sem texto, mostra "Imagem" com o ícone desenhado (sem emoji) e nunca como enquete', () => {
    const html = renderToStaticMarkup(
      <ReplyReference authorName="Armando" preview={textPreview('')} onJump={() => {}} />
    )
    expect(html).not.toContain('🖼')
    expect(html).toMatch(IMAGE_WITH_ICON)
    expect(html).not.toContain('Enquete')
  })

  it('mostra aviso quando a mensagem original foi excluída', () => {
    const html = renderToStaticMarkup(
      <ReplyReference authorName={null} preview={textPreview('')} onJump={() => {}} />
    )
    expect(html).toContain('Mensagem original foi excluída')
  })
})
