import { describe, expect, it } from 'vitest'
import { envFile, hideToken, onlineHint, RUN_COMMAND, sampleCode } from './codeSteps'

describe('passos com código', () => {
  it('o .env leva o token e o endereço deste servidor', () => {
    expect(envFile('sb_abc', 'https://meu.app')).toBe('SALINHA_TOKEN=sb_abc\nSALINHA_URL=https://meu.app\n')
    expect(envFile(null, 'https://meu.app')).toContain('SALINHA_TOKEN=cole-o-token-aqui')
  })

  it('na tela o token aparece escondido', () => {
    expect(hideToken('SALINHA_TOKEN=sb_abcdef\n', 'sb_abcdef')).toBe('SALINHA_TOKEN=sb_••••••••\n')
    expect(hideToken('nada', null)).toBe('nada')
  })

  it('ligou: manda usar o comando só onde o bot já está', () => {
    expect(onlineHint({ name: 'Turma', installed: true })).toBe('Escreva /ola num canal de Turma.')
    for (const t of [null, { name: 'Turma', installed: false }]) expect(onlineHint(t)).toContain('adicione o bot')
  })

  it('o código nunca leva o token e escapa o nome do bot', () => {
    const code = sampleCode("Bot d'água */ `x`\nalert(1)")
    expect(code.split('\n')[0]).toBe("// Bot d'água */ `x` alert(1)")
    expect(code).toContain('process.env.SALINHA_TOKEN')
    expect(code).not.toMatch(/sb_/)
    expect(RUN_COMMAND).toBe('node --env-file=.env bot.mjs')
  })
})
