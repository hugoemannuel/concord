import { Ionicons } from '@expo/vector-icons'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import { radius, spacing } from '../../../../shared/theme/tokens'
import type { CardLook } from '../../lib/cardLook'
import { detectProvider, linkError, linkLabel } from '../../lib/profileLinks'

/** Abre o endereço no navegador; falhar em abrir não pode derrubar a tela. */
export const openExternal = (url: string): void => {
  void Linking.openURL(url).catch(() => {})
}

type IconName = keyof typeof Ionicons.glyphMap

// O ícone de cada serviço, como o LinkIcon do desktop (os que o Ionicons não tem ficam no globo).
const ICON: Record<string, IconName> = {
  steam: 'logo-steam',
  twitch: 'logo-twitch',
  youtube: 'logo-youtube',
  x: 'logo-twitter',
  instagram: 'logo-instagram',
  tiktok: 'logo-tiktok',
  github: 'logo-github',
  reddit: 'logo-reddit',
  discord: 'logo-discord',
  soundcloud: 'logo-soundcloud',
  spotify: 'musical-notes',
  kick: 'game-controller',
  bluesky: 'cloud'
}

interface CardLinksProps {
  links: { url: string }[]
  look: CardLook
  onOpen?: (url: string) => void
}

/** Os links do perfil (Steam, Twitch...), um ícone por serviço, como no desktop. Só http(s) entra. */
export function CardLinks({ links, look, onOpen = openExternal }: CardLinksProps) {
  const valid = links.filter(({ url }) => !linkError(url))
  if (valid.length === 0) return null
  return (
    <View style={styles.list}>
      {valid.map(({ url }) => {
        const provider = detectProvider(url)
        return (
          <Pressable
            key={url}
            accessibilityRole="link"
            accessibilityLabel={`${provider.label}: ${linkLabel(url)}`}
            onPress={() => onOpen(url)}
            hitSlop={6}
            style={({ pressed }) => [styles.icon, { borderColor: `${look.mutedColor}44`, backgroundColor: `${look.textColor}0d` }, pressed && styles.pressed]}
          >
            <Ionicons name={ICON[provider.id] ?? 'globe-outline'} size={20} color={look.textColor} />
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  pressed: { opacity: 0.7 }
})
