import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { VolumeSlider } from '../../call/components/VolumeSlider'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { uploadServerSound } from '../../expressions/api/expressions'
import { UploadSoundSheet } from '../../expressions/components/UploadSoundSheet'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { Perm } from '../../servers/lib/permissions'
import type { SoundboardSound } from '../api/soundboard'
import { triggerSound } from '../lib/soundboardEvents'
import { soundboardLayout } from '../lib/soundboardRules'
import { useSoundboardStore } from '../store/soundboardStore'
import { SoundActionsSheet } from './SoundActionsSheet'
import { SoundEmoji } from './SoundEmoji'

const EMPTY = 'Nenhum som neste servidor ainda.'
const EMPTY_HINT = 'Toque em "Adicionar som" para enviar um áudio de até 15s (5 MB).'

/** 3 por linha no celular; mais em telas largas (cada botão com ~110 dp). */
const columnsFor = (width: number): number => Math.max(3, Math.floor((width - 2 * spacing.lg) / 110))

function SoundButton({ sound, width, onOptions }: { sound: SoundboardSound; width: string; onOptions: (sound: SoundboardSound) => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sound.name}
      accessibilityHint="Segure para ouvir antes, favoritar ou excluir"
      onPress={() => triggerSound(sound.id)}
      onLongPress={() => onOptions(sound)}
      style={({ pressed }) => [styles.sound, { width: width as `${number}%` }, pressed && styles.pressed]}
    >
      <SoundEmoji emoji={sound.emoji} size={fontSize.lg} />
      <Text style={styles.soundName} numberOfLines={1}>
        {sound.name}
      </Text>
    </Pressable>
  )
}

interface SectionProps {
  title: string
  sounds: SoundboardSound[]
  width: string
  onOptions: (sound: SoundboardSound) => void
}

function Section({ title, sounds, width, onOptions }: SectionProps) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.grid}>
        {sounds.map((s) => (
          <SoundButton key={s.id} sound={s} width={width} onOptions={onOptions} />
        ))}
      </View>
    </View>
  )
}

function VolumeRow() {
  const volume = useSoundboardStore((s) => s.volume)
  const setVolume = useSoundboardStore((s) => s.setVolume)
  return (
    <View style={styles.volume}>
      <Text style={styles.sectionTitle}>Volume da mesa</Text>
      <VolumeSlider label="Volume da mesa" value={volume} onChange={setVolume} />
    </View>
  )
}

/** Mesa de sons da chamada: tocar para todos, enviar um som e, segurando, ouvir antes, favoritar ou excluir. */
export function SoundboardSheet({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [options, setOptions] = useState<SoundboardSound | null>(null)
  const { width } = useWindowDimensions()
  const groups = useSoundboardStore((s) => s.groups)
  const favorites = useSoundboardStore((s) => s.favorites)
  const loaded = useSoundboardStore((s) => s.loaded)
  const load = useSoundboardStore((s) => s.load)
  const callServerId = useCallSessionStore((s) => s.serverId)

  useEffect(() => {
    void load()
  }, [load])

  const layout = useMemo(() => soundboardLayout({ groups, favorites, callServerId, search }), [groups, favorites, callServerId, search])
  const canAdd = useServerSettingsAccess(callServerId).can(Perm.ADD_SOUNDS)
  const cell = `${100 / columnsFor(width) - 2}%`
  const nothing = loaded && groups.every((g) => g.sounds.length === 0) && favorites.length === 0

  if (options) return <SoundActionsSheet sound={options} onClose={() => setOptions(null)} />
  if (adding && callServerId) return <UploadSoundSheet upload={(input, file) => uploadServerSound(callServerId, file, { name: input.name, emoji: input.emoji ?? '', duration_ms: input.duration_ms ?? 0 }).then(load)} onClose={() => setAdding(false)} />
  return (
    <ModalSheet title="Mesa de sons" onClose={onClose}>
      <Input label="Buscar som" value={search} onChangeText={setSearch} autoCorrect={false} />
      {canAdd ? <Button title="Adicionar som" variant="secondary" onPress={() => setAdding(true)} /> : null}
      {nothing ? <Text style={styles.empty}>{canAdd ? `${EMPTY} ${EMPTY_HINT}` : EMPTY}</Text> : null}
      {!nothing && search.trim() && layout.favorites.length + layout.sections.length === 0 ? <Text style={styles.empty}>Nenhum som encontrado para essa busca.</Text> : null}
      {layout.favorites.length > 0 ? <Section title="Favoritos" sounds={layout.favorites} width={cell} onOptions={setOptions} /> : null}
      {layout.sections.map((s) => (
        <Section key={s.serverId} title={s.serverName} sounds={s.sounds} width={cell} onOptions={setOptions} />
      ))}
      <VolumeRow />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { color: colors.textMuted, fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sound: { minHeight: MIN_TOUCH + 20, alignItems: 'center', justifyContent: 'center', gap: 2, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  pressed: { opacity: 0.7 },
  soundName: { color: colors.textNormal, fontSize: fontSize.xs, fontWeight: '600', maxWidth: '100%' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm },
  volume: { gap: spacing.sm }
})
