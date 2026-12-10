import { render, screen } from '@testing-library/react-native'
import { XpNextEventBanner } from './XpNextEventBanner'

const natal = {
  id: 0,
  kind: 'feriado' as const,
  percent: 300,
  holiday: 'Natal',
  starts_at: '2026-12-25T03:00:00Z',
  ends_at: '2026-12-26T03:00:00Z'
}

describe('XpNextEventBanner', () => {
  it('tipo, multiplicador e quando, com rótulo para leitor de tela', async () => {
    await render(<XpNextEventBanner event={natal} timeZone="America/Sao_Paulo" />)
    expect(screen.getByText('· sex 25/12, o dia todo')).toBeOnTheScreen()
    expect(screen.getByLabelText('Próximo evento de XP: Feriado Especial: Natal, 3x XP, sex 25/12, o dia todo')).toBeOnTheScreen()
  })
})
