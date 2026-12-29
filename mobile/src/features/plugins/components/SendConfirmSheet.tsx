import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { CheckRow } from '../../bots/components/CheckRow'
import { mentionsEveryone } from '../lib/bridge/sendConsent'

interface SendConfirmSheetProps {
  pluginName: string
  channelName: string
  text: string
  onAnswer: (send: boolean, always: boolean) => void
}

/** O plugin quer mandar uma mensagem em nome da pessoa: mostra o texto e pergunta. */
export function SendConfirmSheet({ pluginName, channelName, text, onAnswer }: SendConfirmSheetProps) {
  const [always, setAlways] = useState(false)
  const refuse = () => onAnswer(false, false)
  return (
    <ModalSheet title="Mandar esta mensagem?" onClose={refuse}>
      <Text style={styles.intro}>
        O plugin {pluginName} quer mandar isto em seu nome, em <Text style={styles.channel}>#{channelName}</Text>:
      </Text>
      <Text style={styles.message}>{text}</Text>
      {mentionsEveryone(text) ? (
        <Text style={styles.everyone}>Esta mensagem chama todo mundo do canal.</Text>
      ) : (
        <CheckRow label="Sempre permitir neste plugin" checked={always} onToggle={() => setAlways((v) => !v)} />
      )}
      <Button title="Mandar" onPress={() => onAnswer(true, always)} />
      <Button title="Não mandar" variant="secondary" onPress={refuse} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  intro: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 },
  channel: { color: colors.textStrong, fontWeight: '700' },
  message: { padding: spacing.md, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.bgSurface, color: colors.textNormal, fontSize: fontSize.sm },
  everyone: { color: colors.textWarning, fontSize: fontSize.sm }
})
