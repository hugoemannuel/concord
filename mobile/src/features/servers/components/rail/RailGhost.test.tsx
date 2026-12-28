import { render, screen } from '@testing-library/react-native'
import type { SharedValue } from 'react-native-reanimated'
import { RailGhost } from './RailGhost'

const servers = ['Alfa', 'Beta'].map((name) => ({ id: name.toLowerCase(), name, owner_id: 'u' }))
const hidden = { includeHiddenElements: true }
const still = { value: 0 } as SharedValue<number>

describe('RailGhost (o ícone que segue o dedo)', () => {
  it('mostra o servidor arrastado', async () => {
    await render(<RailGhost source={{ kind: 'server', serverId: 'beta', folderId: null }} servers={servers} entries={[]} y={still} />)
    expect(screen.getByText('B', hidden)).toBeTruthy()
    expect(screen.queryByText('A', hidden)).toBeNull()
  })

  it('da pasta, mostra os servidores de dentro', async () => {
    const entries = [{ kind: 'folder' as const, id: 'p1', name: 'Jogos', servers }]
    await render(<RailGhost source={{ kind: 'folder', folderId: 'p1' }} servers={servers} entries={entries} y={still} />)
    expect(screen.getByText('A', hidden)).toBeTruthy()
    expect(screen.getByText('B', hidden)).toBeTruthy()
  })
})
