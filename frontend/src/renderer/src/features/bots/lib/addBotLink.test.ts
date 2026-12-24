import { describe, expect, it } from 'vitest'
import { addBotLink, addBotPath, botIdFromClick, botIdFromInput, parseBotId } from './addBotLink'
import { BOT_ID } from './botFixture'

const click = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, defaultPrevented: false }
const LINK = `https://app-salinha.bhrx.com.br/bots/${BOT_ID}/adicionar`

describe('link de adicionar um bot', () => {
  it('monta o caminho e o endereço', () => {
    expect(addBotPath(BOT_ID)).toBe(`/bots/${BOT_ID}/adicionar`)
    expect(addBotLink(BOT_ID, 'https://meu.servidor')).toBe(`https://meu.servidor/bots/${BOT_ID}/adicionar`)
  })

  it('só aceita id de verdade', () => {
    expect(parseBotId(BOT_ID.toUpperCase())).toBe(BOT_ID)
    for (const raw of [undefined, '', 'x', `${BOT_ID}/..`, '../../time']) expect(parseBotId(raw)).toBeNull()
  })

  it('clique simples num link nosso abre no app', () => {
    expect(botIdFromClick({ ...click, href: LINK }, [])).toBe(BOT_ID)
    expect(botIdFromClick({ ...click, href: `${LINK}/?x=1` }, [])).toBe(BOT_ID)
    expect(botIdFromClick({ ...click, href: `https://eu.casa/bots/${BOT_ID}/adicionar` }, ['https://eu.casa'])).toBe(BOT_ID)
  })

  it.each([
    [null],
    ['isto não é link'],
    [`https://evil.com/bots/${BOT_ID}/adicionar`],
    [`https://a:b@app-salinha.bhrx.com.br/bots/${BOT_ID}/adicionar`],
    [`https://app-salinha.bhrx.com.br/bots/${BOT_ID}`]
  ])('segue o caminho normal: %s', (href) => expect(botIdFromClick({ ...click, href }, [undefined])).toBeNull())

  it('com Ctrl ou botão do meio, o navegador decide', () => {
    expect(botIdFromClick({ ...click, href: LINK, ctrlKey: true }, [])).toBeNull()
    expect(botIdFromClick({ ...click, href: LINK, button: 1 }, [])).toBeNull()
  })

  it('lê o que a pessoa colou: link ou id', () => {
    expect(botIdFromInput(` ${LINK} `)).toBe(BOT_ID)
    expect(botIdFromInput(BOT_ID)).toBe(BOT_ID)
    expect(botIdFromInput('ajudante')).toBeNull()
  })
})
