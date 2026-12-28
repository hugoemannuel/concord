import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { darkColors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { useFileActions, type FileAction } from '../../hooks/useFileActions'
import { canCopyImage } from '../../lib/attachments'
import type { ChatFile } from '../../lib/chatFiles'

const ACTIONS: { action: FileAction; icon: 'copy-outline' | 'download-outline' | 'share-social-outline'; label: string }[] = [
  { action: 'copy', icon: 'copy-outline', label: 'Copiar imagem' },
  { action: 'save', icon: 'download-outline', label: 'Salvar imagem' },
  { action: 'share', icon: 'share-social-outline', label: 'Compartilhar imagem' }
]

interface LightboxTopBarProps {
  file: ChatFile
  position: number
  total: number
  /** false: só o fechar. */
  fileActions?: boolean
  top: number
  onClose: () => void
}

/** Em cima da imagem: em qual está ("2 de 5"), copiar, salvar, compartilhar e fechar. */
export function LightboxTopBar({ file, position, total, fileActions = true, top, onClose }: LightboxTopBarProps) {
  const { busy, run } = useFileActions(file)
  const actions = fileActions ? ACTIONS.filter((a) => a.action !== 'copy' || canCopyImage(file.mimeType)) : []
  return (
    <View style={[styles.bar, { top }]}>
      {total > 1 ? <Text style={styles.count}>{`${position} de ${total}`}</Text> : null}
      <View style={styles.buttons}>
        {actions.map(({ action, icon, label }) =>
          busy === action ? (
            <View key={action} style={styles.busy}>
              <ActivityIndicator accessibilityLabel="Carregando" size="small" color={darkColors.textNormal} />
            </View>
          ) : (
            <IconButton key={action} icon={icon} label={label} onMedia onPress={() => run(action)} />
          )
        )}
        <IconButton icon="close" label="Fechar" onMedia onPress={onClose} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: spacing.md, right: spacing.md, flexDirection: 'row', alignItems: 'center' },
  count: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: 'rgba(0,0,0,0.6)', color: darkColors.textNormal, fontSize: fontSize.sm, fontVariant: ['tabular-nums'] },
  buttons: { marginLeft: 'auto', flexDirection: 'row', borderRadius: radius.md, backgroundColor: 'rgba(0,0,0,0.6)' },
  busy: { width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }
})
