import { render, screen } from '@testing-library/react-native'
import { ThemePanel } from './ThemePanel'

jest.mock('expo-router', () => ({ useIsFocused: () => true }))
const extras = {
  shape: { radius: 100, density: 'normal', font: 'outfit' },
  chat: { color: 'rgba(26, 26, 30, 0.6)' },
  side: { color: '#121214', gradient: 'linear-gradient(180deg, #121214, #222233)' },
  art: { color: '#000000', image: { path: '/api/app-theme-images/0f8fad5b-d9cb-469f-a165-70867728950e', blur: 3, veil: 'rgba(0, 0, 0, 0.4)' }, glow: { colors: ['#7c3aed', '#5865f2', '#7c3aed', '#6a4ff0'], opacity: 0.8 } }
}
let mockExtras: unknown = null
jest.mock('../../../shared/theme/tokens', () => Object.defineProperty({ ...jest.requireActual('../../../shared/theme/tokens') }, 'themeExtras', { get: () => mockExtras }))
async function panel(saved: unknown, kind: 'chat' | 'side') {
  mockExtras = saved
  await render(<ThemePanel kind={kind} />)
}
const hidden = { includeHiddenElements: true }

describe('fundo do tema próprio atrás das telas', () => {
  it('tema pronto: nada', async () => {
    await panel(null, 'chat')
    expect(screen.toJSON()).toBeNull()
  })
  it('imagem e brilho atrás, com o painel translúcido por cima', async () => {
    await panel(extras, 'chat')
    expect(screen.getByTestId('theme-glow', hidden)).toBeTruthy()
    expect(JSON.stringify(screen.toJSON())).toContain('app-theme-images')
    expect(JSON.stringify(screen.toJSON())).toContain('rgba(26, 26, 30, 0.6)')
  })
  it('sem arte, o painel leva o degradê', async () => {
    await panel({ ...extras, art: undefined }, 'side')
    expect(screen.queryByTestId('theme-art', hidden)).toBeNull()
    expect(JSON.stringify(screen.toJSON())).toContain('linear-gradient')
  })
})
