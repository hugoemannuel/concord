import { describe, expect, it } from 'vitest'
import type { ServerTheme } from '../api/serverProfile'
import { DEFAULT_SERVER_THEME, pickStarter, removeImage, sameTheme, themeForSave, withCustom } from './themeCustom'

const image = '/api/server-profile-images/01234567-89ab-cdef-0123-456789abcdef'
const theme: ServerTheme = {
  starter: 'oceano',
  image,
  dim: 40,
  custom: { colors: ['#112233', '#445566'], angle: 90, border: '#00ff00', text: '#ffffff', blur: 8, position: 'top' }
}

describe('themeCustom', () => {
  it('muda só o que veio, e a partir de um fundo sem nada feito à mão', () => {
    expect(withCustom(theme, { blur: 2 }).custom).toEqual({ ...theme.custom, blur: 2 })
    expect(withCustom(DEFAULT_SERVER_THEME, { text: '#ffffff' }).custom).toEqual({ text: '#ffffff' })
  })

  it('escolher um fundo pronto traz as cores dele e mantém o ajuste da imagem', () => {
    expect(pickStarter(theme, 'grafite')).toEqual({ starter: 'grafite', image, dim: 40, custom: { blur: 8, position: 'top' } })
  })

  it('tirar a imagem leva o ajuste dela e deixa as cores', () => {
    const next = removeImage(theme)
    expect(next.image).toBe('')
    expect(sameTheme(next, { ...theme, image: '', custom: { colors: ['#112233', '#445566'], angle: 90, border: '#00ff00', text: '#ffffff' } })).toBe(true)
  })

  it('igual sem depender de campo vazio ou ausente', () => {
    expect(sameTheme(DEFAULT_SERVER_THEME, { ...DEFAULT_SERVER_THEME, custom: {} })).toBe(true)
    expect(sameTheme(DEFAULT_SERVER_THEME, { ...DEFAULT_SERVER_THEME, custom: { colors: [], angle: 30, blur: 0, text: '', position: '' } })).toBe(true)
    expect(sameTheme(theme, { ...theme, custom: { ...theme.custom, angle: 91 } })).toBe(false)
    expect(sameTheme(theme, { ...theme, custom: { ...theme.custom, text: '#fffffe' } })).toBe(false)
  })

  it('ao salvar a parte feita à mão vai sempre, para o vazio restaurar o padrão', () => {
    expect(themeForSave(DEFAULT_SERVER_THEME)).toEqual({ starter: '', image: '', dim: 50, custom: {} })
    expect(themeForSave(theme)).toEqual(theme)
  })
})
