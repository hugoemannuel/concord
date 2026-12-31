import { Linking, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Fold } from '../../../shared/ui/Fold'
import type { PhoneAccess } from '../lib/phoneActivity'
import { openPhoneAccess } from '../lib/phoneActivityNative'

const NAME: Record<keyof PhoneAccess, string> = { games: 'Acesso ao uso', music: 'Acesso a notificações' }

/** Ligado aqui, mas o Android ainda não deixa: o atalho para a tela certa e o que fazer se ele recusar. */
export function PhoneAccessNotice({ kind }: { kind: keyof PhoneAccess }) {
  const name = NAME[kind]
  return (
    <View style={styles.card}>
      <Text style={styles.text}>Falta liberar no Android. Toque no botão, procure a Salinha e ligue “{name}”. Até lá, nada é lido nem mostrado.</Text>
      <Button title={`Abrir “${name}”`} onPress={() => void openPhoneAccess(kind)} />
      <Fold title="O Android não deixou ligar?">
        <View style={styles.help}>
          <Text style={styles.muted}>Em apps instalados fora da loja, o Android pode avisar que a configuração é restrita. Abra os dados do app, toque nos três pontos no canto de cima e em “Permitir configurações restritas”. Depois volte aqui e tente de novo.</Text>
          <Button title="Abrir dados do app" variant="secondary" onPress={() => void Linking.openSettings()} />
        </View>
      </Fold>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderNormal, backgroundColor: colors.bgSurface },
  text: { color: colors.textNormal, fontSize: fontSize.sm, lineHeight: 20 },
  help: { gap: spacing.md },
  muted: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 }
})
