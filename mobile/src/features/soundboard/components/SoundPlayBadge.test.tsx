import { render, screen } from '@testing-library/react-native'
import { act } from 'react'
import { useSoundboardStore } from '../store/soundboardStore'
import { SoundPlayBadge } from './SoundPlayBadge'

beforeEach(() => useSoundboardStore.setState(useSoundboardStore.getInitialState()))

describe('SoundPlayBadge', () => {
  it('só aparece enquanto a pessoa toca um som', async () => {
    await render(<SoundPlayBadge userId="u1" />)
    expect(screen.queryByLabelText(/Tocando/)).toBeNull()
    await act(async () => void useSoundboardStore.getState().startPlay('u1', { id: 'a', name: 'Buzina', emoji: '📯' }))
    expect(screen.getByLabelText('Tocando Buzina')).toBeOnTheScreen()
    expect(screen.getByText('📯')).toBeOnTheScreen()
  })
})
