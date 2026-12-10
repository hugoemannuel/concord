import { render, screen } from '@testing-library/react-native'
import { FriendRow } from './FriendRow'

describe('FriendRow', () => {
  it('a moldura (#482) aparece no avatar da pessoa, como na lista de amigos do desktop', async () => {
    await render(<FriendRow name="Ana" decorationUrl={'/api/profile-media/d'} actions={[]} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(screen.getByTestId('avatar-decoration', { includeHiddenElements: true })).toBeTruthy()
  })

  it('sem moldura, só o avatar', async () => {
    await render(<FriendRow name="Ana" actions={[]} />)
    expect(screen.queryByTestId('avatar-decoration', { includeHiddenElements: true })).toBeNull()
  })
})
