import { render, screen } from '@testing-library/react-native'
import { SantaHat } from './SantaHat'

let mockNatal = true
jest.mock('../../../shared/theme/tokens', () => Object.defineProperty({ ...jest.requireActual('../../../shared/theme/tokens') }, 'isNatalTheme', { get: () => mockNatal }))

it('o gorro só aparece com o tema de Natal em uso', async () => {
  await render(<SantaHat width={28} />)
  expect(screen.getByTestId('santa-hat', { includeHiddenElements: true })).toBeTruthy()
  await screen.unmount()
  mockNatal = false
  await render(<SantaHat width={28} />)
  expect(screen.queryByTestId('santa-hat', { includeHiddenElements: true })).toBeNull()
})
