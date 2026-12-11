import { fireEvent, render, screen } from '@testing-library/react-native'
import { StatusSheet } from './StatusSheet'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('StatusSheet', () => {
  it('as quatro escolhas, com a atual marcada e a explicação de cada uma', async () => {
    await render(<StatusSheet status="idle" onSelect={jest.fn()} onClose={jest.fn()} />)
    expect(screen.getByRole('radio', { name: 'Ausente' }).props.accessibilityState).toMatchObject({ checked: true })
    expect(screen.getByRole('radio', { name: 'Online' }).props.accessibilityState).toMatchObject({ checked: false })
    expect(screen.getByText('Você aparecerá offline, mas terá acesso total à Salinha')).toBeOnTheScreen()
  })

  it('escolher troca o status e fecha', async () => {
    const onSelect = jest.fn()
    const onClose = jest.fn()
    await render(<StatusSheet status="online" onSelect={onSelect} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('radio', { name: 'Não perturbe' }))
    expect(onSelect).toHaveBeenCalledWith('dnd')
    expect(onClose).toHaveBeenCalled()
  })
})
