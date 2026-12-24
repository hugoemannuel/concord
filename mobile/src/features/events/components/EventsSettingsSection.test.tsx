import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fetchEventAccess, fetchRoleSettings } from '../api/events'
import { persistRoleChange } from '../lib/roleSettings'
import { resetEventAccessStore } from '../store/eventAccessStore'
import { EventsSettingsSection } from './EventsSettingsSection'

jest.mock('../api/events', () => ({ fetchEventAccess: jest.fn(), fetchRoleSettings: jest.fn() }))
jest.mock('../lib/roleSettings', () => ({ ...jest.requireActual('../lib/roleSettings'), persistRoleChange: jest.fn() }))

const role = { role_id: 'r1', name: 'Moderação', create: false, edit: false, delete: false, configure: false }
const open = async (owner: boolean): Promise<void> => {
  jest.mocked(fetchEventAccess).mockResolvedValue({ owner, configure: true } as never)
  await render(<EventsSettingsSection serverId="s1" />)
  await act(async () => {})
}

beforeEach(() => {
  jest.clearAllMocks()
  resetEventAccessStore()
  jest.mocked(fetchRoleSettings).mockResolvedValue([role])
})

describe('EventsSettingsSection', () => {
  it('liga na hora e volta atrás, com aviso, se o servidor recusar', async () => {
    jest.mocked(persistRoleChange).mockResolvedValue('Sem permissão')
    await open(true)
    await fireEvent(screen.getByLabelText('Criar eventos'), 'valueChange', true)
    await act(async () => {})
    expect(persistRoleChange).toHaveBeenCalledWith('s1', [{ ...role, create: true }], 'r1')
    expect(screen.getByText('Sem permissão')).toBeOnTheScreen()
    expect(screen.getByLabelText('Criar eventos').props.value).toBe(false)
  })

  it('quem não é dono não mexe em "Configurar eventos"', async () => {
    await open(false)
    expect(screen.getByLabelText('Configurar eventos')).toBeDisabled()
    expect(screen.getByText(/Só o dono do servidor/)).toBeOnTheScreen()
  })

  it('sem rede: diz e tenta de novo; sem cargos: explica', async () => {
    jest.mocked(fetchRoleSettings).mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([])
    await open(true)
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await act(async () => {})
    expect(screen.getByText(/ainda não tem cargos/)).toBeOnTheScreen()
  })
})
