import { fullBot } from './botFixture'
import { botTextErrors, botTextPatch, textOfBot } from './botText'

const bot = fullBot({ bio: 'oi' })

describe('textos do bot', () => {
  it('manda só o que mudou, sem as pontas em branco', () => {
    expect(botTextPatch(bot, { ...textOfBot(bot), name: ` ${bot.name} ` })).toEqual({})
    expect(botTextPatch(bot, { ...textOfBot(bot), name: ' Novo ', bio: '' })).toEqual({ name: 'Novo', bio: '' })
  })

  it('confere os limites antes do servidor', () => {
    expect(botTextErrors(textOfBot(bot))).toEqual({})
    expect(botTextErrors({ ...textOfBot(bot), name: '  ' }).name).toBe('Dê um nome ao bot.')
    expect(botTextErrors({ ...textOfBot(bot), name: 'a\u200bb' }).name).toBeTruthy()
    const long = botTextErrors({ name: 'x'.repeat(33), bio: 'x'.repeat(191), description: 'x'.repeat(401) })
    expect(Object.keys(long).sort()).toEqual(['bio', 'description', 'name'])
  })
})
