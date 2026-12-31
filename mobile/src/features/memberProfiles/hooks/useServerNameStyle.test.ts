import { renderHook } from '@testing-library/react-native'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServerNameStyle } from './useServerNameStyle'

const green = { font: 'default', effect: 'solid', colors: ['#00ff00'] }
const red = { font: 'default', effect: 'solid', colors: ['#ff0000'] }
const ana = { id: 'u1', name_style: red }

describe('useServerNameStyle', () => {
  beforeEach(() => useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u1', member_profile: { name_style: green } }, { user_id: 'u2' }] } } as never))

  it('no servidor vale o estilo escolhido para lá, sem o ao vivo da conta por cima', async () => {
    const { result } = await renderHook(() => useServerNameStyle('s1', ana))
    expect(result.current).toEqual({ nameStyle: green })
  })

  it('sem estilo próprio, noutro servidor ou fora de servidor vale o da pessoa', async () => {
    const bia = await renderHook(() => useServerNameStyle('s1', { ...ana, id: 'u2' }))
    expect(bia.result.current).toEqual({ userId: 'u2', nameStyle: red })
    const other = await renderHook(() => useServerNameStyle('s9', ana))
    expect(other.result.current).toEqual({ userId: 'u1', nameStyle: red })
    const direct = await renderHook(() => useServerNameStyle(undefined, ana))
    expect(direct.result.current).toEqual({ userId: 'u1', nameStyle: red })
  })
})
