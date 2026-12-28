import { useState } from 'react'
import type { User } from '../../../auth/store/authStore'
import { profileSoundUrl, soundSummary, type ProfileSoundKind } from '../../../profile/lib/profileSound'
import { ProfileSoundSheet } from './ProfileSoundSheet'
import { Tile } from './ProfileTiles'

const TILES: { kind: ProfileSoundKind; title: string; label: string }[] = [
  { kind: 'entrance', title: 'Som de entrada', label: 'Mudar o som de entrada' },
  { kind: 'exit', title: 'Som de saída', label: 'Mudar o som de saída' },
  { kind: 'live', title: 'Som da live', label: 'Mudar o som da live' }
]

/** Sons de entrada, de saída e da live: "Som personalizado" ou "Som padrão". */
export function SoundTiles({ user }: { user: User }) {
  const [open, setOpen] = useState<ProfileSoundKind | null>(null)
  return (
    <>
      {TILES.map(({ kind, title, label }) => (
        <Tile key={kind} title={title} value={soundSummary(profileSoundUrl(kind, user))} label={label} onPress={() => setOpen(kind)} />
      ))}
      {open ? <ProfileSoundSheet kind={open} user={user} onClose={() => setOpen(null)} /> : null}
    </>
  )
}
