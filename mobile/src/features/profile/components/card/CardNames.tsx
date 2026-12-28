import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../../shared/theme/tokens'
import type { CardLook } from '../../lib/cardLook'
import type { NameStyle } from '../../lib/nameStyle'
import { StyledName } from '../name/StyledName'

interface CardNamesProps {
  /** De quem é o cartão; sem ele (prévia), vale só o estilo que veio. */
  userId?: string
  displayName: string
  username: string
  nameStyle?: Partial<NameStyle> | null
  /** Apelido no servidor de onde o perfil foi aberto: em destaque, com o nome de exibição embaixo. */
  nickname?: string | null
  /** O apelido que dei a este amigo: ganha o destaque, com o nome de verdade embaixo. */
  friendNickname?: string
  pronouns?: string
  /** O próprio perfil: "(você)" ao lado do nome. */
  you?: boolean
  isBot?: boolean
  /** A fileira de badges, ao lado do usuário (como no desktop). */
  badges?: ReactNode
  /** A tag de servidor que a pessoa usa. */
  tag?: ReactNode
  look: CardLook
}

/** Nome (apelido ou o nome com o estilo), "(você)", e a linha "usuario · pronomes" com o selo BOT e as badges. */
export function CardNames({ userId, displayName, username, nameStyle, nickname, friendNickname, pronouns, you, isBot, badges, tag, look }: CardNamesProps) {
  const pronounsText = pronouns?.trim()
  const highlighted = friendNickname || nickname?.trim()
  return (
    <View style={styles.names}>
      <View style={styles.line}>
        <StyledName name={highlighted || displayName} userId={userId} nameStyle={highlighted ? null : nameStyle} numberOfLines={2} style={[styles.name, { color: look.textColor }]} />
        {you ? <Text style={[styles.you, { color: look.mutedColor }]}>(você)</Text> : null}
      </View>
      {highlighted ? (
        <View style={styles.line}>
          <StyledName name={displayName} userId={userId} nameStyle={nameStyle} style={[styles.real, { color: look.textColor }]} />
          {friendNickname && nickname ? (
            <Text numberOfLines={1} style={[styles.small, { color: look.mutedColor }]}>
              · {nickname} neste servidor
            </Text>
          ) : null}
        </View>
      ) : null}
      <View style={styles.sub}>
        {username || pronounsText ? (
          <Text numberOfLines={1} style={[styles.small, { color: look.mutedColor }]}>
            {username}
            {username && pronounsText ? ' · ' : ''}
            {pronounsText ? <Text testID="card-pronouns">{pronounsText}</Text> : null}
          </Text>
        ) : null}
        {isBot ? <Text style={styles.bot}>BOT</Text> : null}
        {tag}
        {badges}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  names: { gap: 2 },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  name: { flexShrink: 1, fontSize: fontSize.xl, fontWeight: '800' },
  you: { fontSize: fontSize.xs, fontWeight: '500' },
  real: { flexShrink: 1, fontSize: fontSize.sm, fontWeight: '600' },
  sub: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: 2 },
  small: { flexShrink: 1, fontSize: fontSize.sm },
  bot: { paddingHorizontal: 6, borderRadius: radius.sm, backgroundColor: colors.brand, color: '#fff', fontSize: 10, fontWeight: '800', overflow: 'hidden' }
})
