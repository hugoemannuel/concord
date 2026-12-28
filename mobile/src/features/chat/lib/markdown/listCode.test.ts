import { parseBlocks } from './parseBlocks'
import { stripMarkdown } from './stripMarkdown'

const t = (text: string) => [{ type: 'text', text }]

describe('bloco de código dentro da lista', () => {
  it('``` logo depois do marcador fica no item, e a lista continua', () => {
    expect(parseBlocks('- ```js\nif (a) {\n  b()\n}\n```\n- dois')).toEqual([
      {
        type: 'list',
        ordered: false,
        start: 1,
        items: [
          { children: [], nested: null, code: [{ type: 'code', lang: 'js', text: 'if (a) {\n  b()\n}' }] },
          { children: t('dois'), nested: null }
        ]
      }
    ])
  })

  it('``` recuado embaixo do item entra nele sem o recuo, e a numeração não recomeça', () => {
    expect(parseBlocks('1. Rode:\n   ```bash\n   cd app\n     yarn dev\n   ```\n1. Pronto')).toEqual([
      {
        type: 'list',
        ordered: true,
        start: 1,
        items: [
          { children: t('Rode:'), nested: null, code: [{ type: 'code', lang: 'bash', text: 'cd app\n  yarn dev' }] },
          { children: t('Pronto'), nested: null }
        ]
      }
    ])
  })

  it('no item aninhado, o código fica no aninhado', () => {
    const [list] = parseBlocks('- a\n  - b\n    ```\n    x\n    ```\n- c')
    expect(list).toMatchObject({ items: [{ nested: { items: [{ children: t('b'), code: [{ text: 'x' }] }] } }, { children: t('c') }] })
  })

  it('sem fechamento continua texto; aberto e fechado na mesma linha continua código no meio da frase', () => {
    expect(parseBlocks('- ```js\nsem fim').map((b) => b.type)).toEqual(['list', 'paragraph'])
    expect(parseBlocks('1. ```a```')).toMatchObject([{ items: [{ children: [{ type: 'code', text: 'a' }] }] }])
  })

  it('a prévia de uma linha traz o código do item', () => {
    expect(stripMarkdown('- ```js\nx = 1\n```\n- dois')).toBe('x = 1\ndois')
  })
})
