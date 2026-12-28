import { fireEvent, render, screen } from '@testing-library/react-native'
import { useFriendsStore } from '../../friends/store/friendsStore'
import { ReactionChips } from './ReactionChips'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../profile/api/users', () => ({ getProfile: jest.fn().mockRejectedValue(new Error('rede')) }))

jest.mock('../api/expressions', () => ({
  MAX_RESOLVE: 100,
  resolveEmojis: jest.fn().mockResolvedValue({ emojis: [{ id: '11111111-1111-1111-1111-111111111111', name: 'gato' }] })
}))
jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const reactions = [
  { emoji: '👍', count: 2, user_ids: ['eu', 'ana'] },
  { emoji: '🔥', count: 1, user_ids: ['ana'] }
]

describe('ReactionChips', () => {
  it('mostra a contagem e marca a minha', async () => {
    await render(<ReactionChips reactions={reactions} meId="eu" canReact onToggle={jest.fn()} onAdd={jest.fn()} />)
    expect(screen.getByLabelText('👍: 2 reações')).toBeSelected()
    expect(screen.getByLabelText('🔥: 1 reação')).not.toBeSelected()
  })

  it('diz quantas são super', async () => {
    await render(<ReactionChips reactions={[{ ...reactions[0]!, super_user_ids: ['ana'] }]} meId="eu" canReact onToggle={jest.fn()} onAdd={jest.fn()} />)
    expect(screen.getByLabelText('👍: 2 reações, 1 super')).toBeOnTheScreen()
  })

  it('tocar no chip põe ou tira; o "+" abre os emojis', async () => {
    const onToggle = jest.fn()
    const onAdd = jest.fn()
    await render(<ReactionChips reactions={reactions} meId="eu" canReact onToggle={onToggle} onAdd={onAdd} />)
    await fireEvent.press(screen.getByLabelText('🔥: 1 reação'))
    expect(onToggle).toHaveBeenCalledWith('🔥')
    await fireEvent.press(screen.getByLabelText('Adicionar reação'))
    expect(onAdd).toHaveBeenCalled()
  })

  it('sem permissão: só a minha dá para tirar, e não há "+"', async () => {
    const onToggle = jest.fn()
    await render(<ReactionChips reactions={reactions} meId="eu" canReact={false} onToggle={onToggle} onAdd={jest.fn()} />)
    expect(screen.getByLabelText('🔥: 1 reação')).toBeDisabled()
    await fireEvent.press(screen.getByLabelText('👍: 2 reações'))
    expect(onToggle).toHaveBeenCalledWith('👍')
    expect(screen.queryByLabelText('Adicionar reação')).toBeNull()
  })

  it('emoji personalizado da reação (<:id>) aparece pelo nome, não pelo código', async () => {
    const custom = [{ emoji: '<:11111111-1111-1111-1111-111111111111>', count: 1, user_ids: ['ana'] }]
    await render(<ReactionChips reactions={custom} meId="eu" canReact onToggle={jest.fn()} onAdd={jest.fn()} />)
    expect(await screen.findByLabelText(':gato:: 1 reação')).toBeOnTheScreen()
    expect(screen.queryByText('<:11111111-1111-1111-1111-111111111111>')).toBeNull()
  })

  it('segurar mostra quem reagiu, mesmo sem poder reagir; tocar na pessoa abre o perfil', async () => {
    useFriendsStore.setState({ friends: [{ id: 'ana', username: 'ana', display_name: 'Ana' }] })
    const onOpenProfile = jest.fn()
    const boosted = [{ ...reactions[0]!, super_user_ids: ['ana'] }]
    await render(<ReactionChips reactions={boosted} meId="eu" canReact={false} onToggle={jest.fn()} onAdd={jest.fn()} onOpenProfile={onOpenProfile} />)
    await fireEvent(screen.getByLabelText('👍: 2 reações, 1 super'), 'longPress')
    expect(screen.getByText('Quem reagiu com 👍')).toBeOnTheScreen()
    expect(screen.getByText('Super')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ana' }))
    expect(onOpenProfile).toHaveBeenCalledWith('ana')
    expect(screen.queryByText('Quem reagiu com 👍')).toBeNull()
  })
})
