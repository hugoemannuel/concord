import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { NameStyleSource } from '../../memberProfiles/lib/serverNameStyle'
import { StyledName } from '../../profile/components/name/StyledName'

interface ChannelHeaderProps {
  name: string
  /** DM 1 a 1: a fonte e o efeito do nome da pessoa. */
  nameLook?: NameStyleSource
  /** "#" no canal (padrão), "@" na DM 1 a 1, vazio no grupo. */
  prefix?: string
  /** Na conversa, a foto da pessoa ou o ícone do grupo, no lugar do prefixo. */
  avatar?: ReactNode
  /** Linha menor embaixo do nome (no tópico, o canal de onde ele saiu; na DM, o @ e o status). */
  subtitle?: string
  onBack: () => void
  /** Tocar no nome: na DM 1 a 1, o perfil da pessoa; no canal, os membros. Sem ele, o nome é só texto. */
  onPressName?: () => void
  /** Chamada de voz privada (só na DM 1 a 1). Sem ele, não há botão de ligar. */
  onCall?: () => void
  /** Canal de servidor: o ícone de membros no canto direito (como no Discord). */
  onOpenMembers?: () => void
  /** Antes dos botões da direita (ex.: o relógio das mensagens temporárias). */
  extra?: ReactNode
}

/** Topo do chat: voltar para a lista e o nome do canal. */
export function ChannelHeader({ name, nameLook, prefix = '#', avatar, subtitle, onBack, onPressName, onCall, onOpenMembers, extra }: ChannelHeaderProps) {
  const identity = (
    <>
      {avatar ?? (prefix ? <Text style={styles.hash}>{prefix}</Text> : null)}
      <View style={styles.texts}>
        <StyledName name={name} {...nameLook} style={styles.name} />
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </>
  )
  return (
    <View style={styles.bar}>
      <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
      {onPressName ? (
        <Pressable accessibilityRole="button" accessibilityLabel={subtitle ? `${name}, ${subtitle}` : name} onPress={onPressName} style={styles.identity}>
          {identity}
        </Pressable>
      ) : (
        <View style={styles.identity}>{identity}</View>
      )}
      {extra}
      {onCall ? <IconButton icon="call" label="Iniciar chamada de voz" onPress={onCall} /> : null}
      {onOpenMembers ? <IconButton icon="people" label="Membros" onPress={onOpenMembers} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, backgroundColor: colors.bgPrimary, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  hash: { color: colors.interactiveNormal, fontSize: fontSize.lg },
  identity: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH + 4, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs }
})
