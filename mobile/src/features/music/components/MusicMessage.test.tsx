import { fireEvent, render, screen } from '@testing-library/react-native'
import { MusicMessage } from './MusicMessage'

describe('MusicMessage', () => {
  it('nome, selo BOT, hora e texto com negrito', async () => {
    await render(<MusicMessage content="🎵 adicionou **Boa noite**" createdAt="2026-10-28T09:05:00Z" timeZone="UTC" />)
    expect(screen.getByText('Maestro')).toBeOnTheScreen()
    expect(screen.getByText('BOT')).toBeOnTheScreen()
    expect(screen.getByText('09:05')).toBeOnTheScreen()
    expect(screen.getByText('Boa noite')).toBeOnTheScreen()
  })
})
