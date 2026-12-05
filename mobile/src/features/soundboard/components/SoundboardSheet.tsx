import { useEffect, useMemo, useState } from 'react'
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { stepVolume, volumePercent } from '../../call/lib/userVolume'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import type { SoundboardSound } from '../api/soundboard'
import { triggerSound } from '../lib/soundboardEvents'
import { soundboardLayout } from '../lib/soundboardRules'
import { useSoundboardStore } from '../store/soundboardStore'
import { SoundEmoji } from './SoundEmoji'

const EMPTY = 'Nenhum som por aqui. Os sons são enviados pelo app do computador.'

/** 3 por linha no celular; mais em telas largas (cada botão com ~110 dp). */
const columnsFor = (width: number): number => Math.max(3, Math.floor((width - 2 * spacing.lg) / 110))

function SoundButton({ sound, favorite, width }: { sound: SoundboardSound; favorite: boolean; width: string }) {
  const toggleFavorite = useSoundboardStore((s) => s.toggleFavorite)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sound.name}
      accessibilityHint={favorite ? 'Segure para tirar dos favoritos' : 'Segure para favoritar'}
      onPress={() => triggerSound(sound.id)}
      onLongPress={() => void toggleFavorite(sound.id).catch(() => undefined)}
      style={({ pressed }) => [styles.sound, { width: width as `${number}%` }, pressed && styles.pressed]}
    >
      <SoundEmoji emoji={sound.emoji} size={fontSize.lg} />
      <Text style={styles.soundName} numberOfLines={1}>
        {sound.name}
      </Text>
    </Pressable>
  )
}

function Section({ title, sounds, favoriteIds, width }: { title: string; sounds: SoundboardSound[]; favoriteIds: Set<string>; width: string }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      <View style={styles.grid}>
        {sounds.map((s) => (
          <SoundButton key={s.id} sound={s} favorite={favoriteIds.has(s.id)} width={width} />
        ))}
      </View>
    </View>
  )
}

function VolumeRow() {
  const volume = useSoundboardStore((s) => s.volume)
  const setVolume = useSoundboardStore((s) => s.setVolume)
  return (
    <View style={styles.volume} accessible accessibilityRole="adjustable" accessibilityLabel="Volume da mesa" accessibilityValue={{ text: volumePercent(volume) }}>
      <Text style={styles.sectionTitle}>Volume da mesa</Text>
      <View style={styles.volumeRow}>
        <IconButton icon="remove" label="Diminuir volume da mesa" onPress={() => setVolume(stepVolume(volume, -1))} />
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${volume * 100}%` }]} />
        </View>
        <IconButton icon="add" label="Aumentar volume da mesa" onPress={() => setVolume(stepVolume(volume, 1))} />
        <Text style={styles.percent}>{volumePercent(volume)}</Text>
      </View>
    </View>
  )
}

/** Mesa de sons da chamada: tocar um som e favoritar (enviar e apagar ficam no desktop). */
export function SoundboardSheet({ onClose }: { onClose: () => void }) {
  const [search, setSearch] = useState('')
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
  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites])
  const cell = `${100 / columnsFor(width) - 2}%`
  const nothing = loaded && groups.every((g) => g.sounds.length === 0) && favorites.length === 0

  return (
    <ModalSheet title="Mesa de sons" onClose={onClose}>
      <Input label="Buscar som" value={search} onChangeText={setSearch} autoCorrect={false} />
      {nothing ? <Text style={styles.empty}>{EMPTY}</Text> : null}
      {layout.favorites.length > 0 ? <Section title="Favoritos" sounds={layout.favorites} favoriteIds={favoriteIds} width={cell} /> : null}
      {layout.sections.map((s) => (
        <Section key={s.serverId} title={s.serverName} sounds={s.sounds} favoriteIds={favoriteIds} width={cell} />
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
  volume: { gap: spacing.sm },
  volumeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.bgAccent, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.brand },
  percent: { width: 48, textAlign: 'right', color: colors.textNormal, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] }
})
