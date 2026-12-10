import { render, screen } from '@testing-library/react-native'
import { Nameplate } from './Nameplate'

describe('Nameplate', () => {
  it('faixa (#482): a imagem parada atrás da linha, com o degradê da cor do fundo', async () => {
    await render(<Nameplate url="/api/profile-media/a_f" fade="#111214" />)
    expect(screen.getByTestId('nameplate-image', { includeHiddenElements: true }).props.source).toEqual({ uri: 'http://localhost:8080/api/profile-media/a_f/static' })
    expect(screen.getByTestId('nameplate-fade', { includeHiddenElements: true })).toHaveStyle({ backgroundImage: 'linear-gradient(90deg, #111214 10%, transparent 80%)' })
  })

  it('sem faixa não desenha nada', async () => {
    await render(<Nameplate url={null} fade="#111214" />)
    expect(screen.queryByTestId('nameplate-image', { includeHiddenElements: true })).toBeNull()
  })
})
