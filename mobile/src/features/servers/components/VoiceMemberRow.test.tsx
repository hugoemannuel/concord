import { render, screen } from '@testing-library/react-native'
import { NO_VOICE } from '../../call/lib/callTypes'
import { VoiceMemberRow } from './VoiceMemberRow'

describe('VoiceMemberRow', () => {
  it('quem está no canal de voz mostra a moldura (#482) no avatar', async () => {
    await render(<VoiceMemberRow member={{ id: 'u1', username: 'ana', display_name: 'Ana', avatar_decoration_url: '/api/profile-media/d', voice: NO_VOICE }} />)
    expect(screen.getByLabelText('Ana')).toBeOnTheScreen()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
  })

  it('quem transmite ganha o selo de ao vivo, junto do mudo', async () => {
    await render(<VoiceMemberRow member={{ id: 'u1', username: 'ana', display_name: 'Ana', live: true, voice: { ...NO_VOICE, muted: true } }} />)
    expect(screen.getByLabelText('Ana, silenciado, ao vivo')).toBeOnTheScreen()
    expect(screen.getByText('LIVE')).toBeOnTheScreen()
  })
})
