import { Linking } from 'react-native'
import { returnToProgram } from './returnToProgram'

describe('returnToProgram', () => {
  const openURL = jest.spyOn(Linking, 'openURL')
  beforeEach(() => openURL.mockReset().mockResolvedValue(true as never))
  afterAll(() => openURL.mockRestore())

  it('abre o endereço do programa', async () => {
    expect(await returnToProgram('https://claude.ai/cb?code=x')).toBe(true)
    expect(openURL).toHaveBeenCalledWith('https://claude.ai/cb?code=x')
  })

  it('endereço que não vale nem chega ao sistema', async () => {
    for (const bad of ['javascript:alert(1)', 'intent://x#Intent;end', 'salinha://convite/K7P2QX9M', '']) {
      expect(await returnToProgram(bad)).toBe(false)
    }
    expect(openURL).not.toHaveBeenCalled()
  })

  it('nada instalado para abrir: diz que não voltou', async () => {
    openURL.mockRejectedValue(new Error('No Activity found'))
    expect(await returnToProgram('cursor://x/y?code=a')).toBe(false)
  })
})
