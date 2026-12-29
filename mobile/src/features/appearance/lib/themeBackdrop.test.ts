import { backdropFx } from './themeBackdrop'

describe('efeito do fundo do app', () => {
  it('sem efeito, nada a desenhar', () => {
    expect(backdropFx(undefined)).toBeNull()
    expect(backdropFx({ effect: 'none' })).toBeNull()
  })
  it('usa o mesmo efeito do cartão, com os ajustes do tema', () => {
    const fx = backdropFx({ effect: 'snow', effectColor: '#ff0000', effectArea: 'banner' })
    expect(fx).toMatchObject({ id: 'snow', params: { color: '#ff0000' }, look: { area: 'banner' } })
  })
})
