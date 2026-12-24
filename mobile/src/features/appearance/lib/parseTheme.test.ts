import { parseGradient, parseThemeInput } from './parseTheme'

const base = { accent: '#5865F2', background: '#111111', sidebar: '#222222', card: '#333333', text: '#ffffff', glow: '' }

describe('parseGradient', () => {
  it('guarda tipo, ângulo e cores válidas (minúsculas)', () => {
    expect(parseGradient({ type: 'radial', angle: 90, colors: ['#ABCDEF', '#000000'] })).toEqual({ type: 'radial', angle: 90, colors: ['#abcdef', '#000000'] })
  })

  it('tipo e ângulo inválidos ganham o padrão; cor inválida, demais ou nenhuma derruba o degradê', () => {
    expect(parseGradient({ type: 'x', angle: 999, colors: ['#000000'] })).toEqual({ type: 'linear', angle: 180, colors: ['#000000'] })
    for (const colors of [[], ['azul'], Array(20).fill('#000000'), 'azul']) expect(parseGradient({ colors })).toBeUndefined()
    expect(parseGradient(null)).toBeUndefined()
  })
})

describe('parseThemeInput', () => {
  it('cor básica faltando ou brilho inválido: não é um tema', () => {
    expect(parseThemeInput({ ...base, card: undefined })).toBeNull()
    expect(parseThemeInput({ ...base, glow: 'x' })).toBeNull()
    expect(parseThemeInput('tema')).toBeNull()
  })

  it('o que só o desktop desenha passa inteiro, para salvar pelo app não apagar', () => {
    const theme = parseThemeInput({ ...base, gradients: { background: { type: 'linear', angle: 45, colors: ['#111111', '#222222'] } }, glass: 40 })
    expect(theme).toMatchObject({ accent: '#5865f2', glass: 40, gradients: { background: { angle: 45, colors: ['#111111', '#222222'] } } })
  })
})
