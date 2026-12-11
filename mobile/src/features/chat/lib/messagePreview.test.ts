import { messagePreview } from './messagePreview'

describe('messagePreview', () => {
  it('texto vira uma linha só', () => {
    expect(messagePreview({ content: 'oi\n\ntudo bem?' })).toBe('oi tudo bem?')
  })

  it('sem texto: figurinha, GIF e anexos como no desktop', () => {
    expect(messagePreview({ content: '', sticker: { id: 's', server_id: 'v', name: 'gato', content_type: 'image/png' } })).toBe('Figurinha :gato:')
    expect(messagePreview({ content: '', deleted_sticker_name: 'velha' })).toBe('Figurinha :velha:')
    expect(messagePreview({ content: '', gif_url: 'https://x/g.gif' })).toBe('GIF')
    const image = { id: 'a', kind: 'image' as const, content_type: 'image/png', filename: 'f.png', size_bytes: 1 }
    expect(messagePreview({ content: '', attachments: [image] })).toBe('Imagem')
    expect(messagePreview({ content: '', attachments: [image, image] })).toBe('2 anexos')
    expect(messagePreview({ content: '', attachments: [{ ...image, kind: 'video' }] })).toBe('Vídeo')
    expect(messagePreview({ content: '', attachments: [{ ...image, kind: 'audio' }] })).toBe('Áudio')
  })

  it('nada para mostrar: texto vazio', () => {
    expect(messagePreview({ content: '' })).toBe('')
  })

  it('tira o Markdown, como a prévia do desktop', () => {
    expect(messagePreview({ content: '**forte** e `código` ||segredo||' })).not.toMatch(/[*`|]/)
  })

  it('enquete mostra a pergunta; visualização única, o rótulo do desktop', () => {
    const poll = { question: 'Jantar?', answers: [], allow_multiselect: false, expires_at: '', total_voters: 0 }
    expect(messagePreview({ content: '', poll })).toBe('Jantar?')
    const view_once = { id: 'v', kind: 'video' as const, gone: false, viewer_ids: [], recipient_ids: [], recipient_count: 1 }
    expect(messagePreview({ content: '', view_once })).toBe('Vídeo de visualização única')
  })
})
