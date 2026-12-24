import { addBotLink, botIdFromInput, botIdFromLink, parseBotId } from './addBotLink'

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const SERVER = 'https://api.exemplo.com/api'

describe('link de adicionar bot', () => {
  it('monta e lê o próprio link', () => {
    expect(addBotLink(ID)).toBe(`https://app-salinha.bhrx.com.br/bots/${ID}/adicionar`)
    expect(botIdFromLink(addBotLink(ID.toUpperCase()), SERVER)).toBe(ID)
    expect(botIdFromLink(`https://api.exemplo.com/bots/${ID}/adicionar/`, SERVER)).toBe(ID)
  })

  it('outro site, outro caminho, usuário no endereço ou lixo: não é nosso', () => {
    for (const href of [
      `https://mau.com/bots/${ID}/adicionar`,
      `https://app-salinha.bhrx.com.br@mau.com/bots/${ID}/adicionar`,
      `https://eu@app-salinha.bhrx.com.br/bots/${ID}/adicionar`,
      `https://app-salinha.bhrx.com.br/bots/${ID}`,
      'https://app-salinha.bhrx.com.br/bots/abc/adicionar',
      'nada'
    ]) {
      expect(botIdFromLink(href, SERVER)).toBeNull()
    }
  })

  it('aceita o link colado ou só o id', () => {
    expect(botIdFromInput(` ${addBotLink(ID)} `)).toBe(ID)
    expect(botIdFromInput(ID.toUpperCase())).toBe(ID)
    expect(botIdFromInput(`salinha://bots/${ID}/adicionar`)).toBe(ID)
    expect(botIdFromInput(`outro://bots/${ID}/adicionar`)).toBeNull()
    expect(botIdFromInput('oi')).toBeNull()
    expect(botIdFromInput('')).toBeNull()
    expect(parseBotId(undefined)).toBeNull()
  })
})
