import type { NameStyle } from '../../profile/lib/nameStyle'
import StyledName from '../../profile/components/StyledName'
import { useFriendLook } from '../hooks/useFriendNames'

/** O nome de um amigo numa lista: o apelido que dei (sem estilo) ou o nome dele. */
export default function FriendNameText({
  friend
}: {
  friend: { id: string; username: string; display_name?: string; name_style?: NameStyle | null }
}): React.JSX.Element {
  const look = useFriendLook(friend.id, { name: friend.display_name || friend.username })
  return <StyledName name={look.name} userId={friend.id} style={look.nicknamed ? null : friend.name_style} />
}
