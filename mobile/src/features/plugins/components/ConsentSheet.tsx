import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { ServerPlugin } from '../api/plugins'
import { missingPermissions } from '../lib/permissions'
import { PermissionList } from './PermissionList'
import { UnverifiedNotice } from './PluginBadges'

/** Os textos de cada caso: ligar pela primeira vez ou aceitar o que a versão nova pede. */
function wording(plugin: ServerPlugin) {
  if (plugin.enabled) {
    return { title: `${plugin.name} quer mais permissões`, intro: 'O autor mudou o plugin e ele agora pede mais:', accept: 'Aceitar', asked: missingPermissions(plugin) }
  }
  return { title: `Ligar ${plugin.name}?`, intro: `Feito por @${plugin.author_username}. Ligado, ele vai poder:`, accept: 'Ligar', asked: plugin.permissions }
}

/** Pergunta da pessoa antes de ligar um plugin (ou quando ele passa a pedir mais). */
export function ConsentSheet({ plugin, onAnswer }: { plugin: ServerPlugin; onAnswer: (accepted: boolean) => void }) {
  const { title, intro, accept, asked } = wording(plugin)
  return (
    <ModalSheet title={title} onClose={() => onAnswer(false)}>
      <UnverifiedNotice plugin={plugin} />
      <Text style={styles.intro}>{intro}</Text>
      <PermissionList permissions={asked} />
      <Text style={styles.never}>Ele nunca recebe sua senha nem seu e-mail.</Text>
      <Button title={accept} onPress={() => onAnswer(true)} />
      <Button title="Agora não" variant="secondary" onPress={() => onAnswer(false)} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  intro: { color: colors.textSecondary, fontSize: fontSize.sm },
  never: { color: colors.textMuted, fontSize: fontSize.xs }
})
