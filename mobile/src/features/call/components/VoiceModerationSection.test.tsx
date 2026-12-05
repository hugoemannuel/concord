import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { disconnectParticipant, moveToVoiceChannel, setServerMute } from '../api/calls'
import { NO_VOICE } from '../lib/callTypes'
import { VoiceModerationSection } from './VoiceModerationSection'

jest.mock('../api/calls', () => ({
  setServerMute: jest.fn().mockResolvedValue(undefined),
  setServerDeafen: jest.fn().mockResolvedValue(undefined),
  disconnectParticipant: jest.fn().mockResolvedValue(undefined),
  moveToVoiceChannel: jest.fn().mockResolvedValue({})
}))

const spot = { callId: 'c1', channelId: 'voz1', voice: NO_VOICE }
const all = { mute: true, deafen: true, disconnect: true, move: true }
const props = { spot, userId: 'u2', name: 'Bia', powers: all, targets: [{ id: 'voz2', name: 'Jogos' }], onDone: jest.fn() }

describe('VoiceModerationSection', () => {
  beforeEach(() => jest.clearAllMocks())

  it('sem nenhum poder não mostra nada', async () => {
    await render(<VoiceModerationSection {...props} powers={{ mute: false, deafen: false, disconnect: false, move: false }} />)
    expect(screen.queryByText('Voz')).toBeNull()
  })

  it('silenciar no servidor chama a API e fecha', async () => {
    const onDone = jest.fn()
    await render(<VoiceModerationSection {...props} onDone={onDone} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Silenciar no servidor' }))
    await waitFor(() => expect(onDone).toHaveBeenCalled())
    expect(setServerMute).toHaveBeenCalledWith('c1', 'u2', true)
  })

  it('já silenciada: o item libera a fala', async () => {
    await render(<VoiceModerationSection {...props} spot={{ ...spot, voice: { ...NO_VOICE, serverMuted: true, serverDeafened: true } }} />)
    expect(screen.getByRole('menuitem', { name: 'Liberar a fala no servidor' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Liberar o áudio no servidor' })).toBeOnTheScreen()
  })

  it('mover para abre os canais e leva a pessoa', async () => {
    await render(<VoiceModerationSection {...props} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Mover para' }))
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Jogos' }))
    await waitFor(() => expect(moveToVoiceChannel).toHaveBeenCalledWith('u2', 'voz2'))
  })

  it('desconectar da chamada', async () => {
    await render(<VoiceModerationSection {...props} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Desconectar da chamada' }))
    await waitFor(() => expect(disconnectParticipant).toHaveBeenCalledWith('c1', 'u2'))
  })
})
