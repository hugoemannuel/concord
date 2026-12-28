import { Ionicons } from '@expo/vector-icons'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { SelectField } from '../../../../shared/ui/SelectField'
import type { Bot, InstallTarget } from '../../api/bots'
import type { Loaded } from '../../hooks/useLoad'
import { addBotLink } from '../../lib/addBotLink'
import { CopyBox } from '../CopyBox'
import { LoadGate } from '../LoadGate'

function NoServer({ bot }: { bot: Bot }) {
  const isPublic = bot.visibility === 'public'
  return (
    <>
      <Text style={styles.hint}>Você ainda não gerencia nenhum servidor. Crie um no botão + da barra de servidores{isPublic ? ' ou mande este link a quem gerencia:' : '.'}</Text>
      {isPublic ? <CopyBox label="Link para adicionar" value={addBotLink(bot.id)} copyLabel="Copiar link" /> : null}
    </>
  )
}

interface ServerChooserProps {
  bot: Bot
  targets: Loaded<InstallTarget[]>
  target: InstallTarget | null
  onPick: (serverId: string) => void
  /** Abre a confirmação de adicionar, já com o servidor. */
  onAdd: (serverId: string) => void
}

/** Onde o bot vai ficar: escolhe o servidor e já o coloca lá. */
export function ServerChooser({ bot, targets, target, onPick, onAdd }: ServerChooserProps) {
  return (
    <LoadGate state={targets} failedText="Não foi possível carregar os seus servidores.">
      {(list) =>
        target ? (
          <>
            <SelectField label="Servidor" value={target.id} options={list.map((t) => ({ value: t.id, label: t.name }))} onChange={onPick} />
            {target.installed ? (
              <View style={styles.here}>
                <Ionicons name="checkmark" size={18} color={colors.textPositive} />
                <Text style={styles.hereText}>Já está aqui</Text>
              </View>
            ) : (
              <Button title="Adicionar aqui" onPress={() => onAdd(target.id)} />
            )}
          </>
        ) : (
          <NoServer bot={bot} />
        )
      }
    </LoadGate>
  )
}

const styles = StyleSheet.create({
  hint: { color: colors.textMuted, fontSize: fontSize.sm },
  here: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  hereText: { color: colors.textPositive, fontSize: fontSize.sm, fontWeight: '600' }
})
