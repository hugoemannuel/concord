import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { usePhoneAccess } from '../hooks/usePhoneAccess'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'
import { PhoneAccessNotice } from './PhoneAccessNotice'

/** Como o jogo aparece, e o que já foi reconhecido neste celular. */
function Choices() {
  const prefs = usePhoneActivityPrefsStore((s) => s.prefs)
  const { set, switchItem } = usePhoneActivityPrefsStore.getState()
  return (
    <>
      <SettingsBlock title="Como aparece">
        <SwitchRow title="Mostrar o tempo" description="Há quanto tempo você joga." value={prefs.showTime} onChange={(showTime) => set({ showTime })} />
        <SwitchRow
          title="Mostrar na hora o que for novo"
          description="Desligado, um jogo reconhecido pela primeira vez fica escondido até você ligar na lista."
          value={prefs.newItemsShown}
          onChange={(newItemsShown) => set({ newItemsShown })}
        />
      </SettingsBlock>
      {prefs.items.length > 0 ? (
        <SettingsBlock title="Reconhecidos neste celular" hint="Desligue o que você não quer mostrar.">
          {prefs.items.map(({ name, on }) => (
            <SwitchRow key={name} title={name} value={on} onChange={(value) => switchItem(name, value)} />
          ))}
        </SettingsBlock>
      ) : null}
    </>
  )
}

/** Configurações → Atividade → Neste celular (ADR 0164): vem ligado, mas só vale com o acesso do Android. */
export function PhoneActivitySettings() {
  const allowed = usePhoneAccess()
  const on = usePhoneActivityPrefsStore((s) => s.prefs.games)
  const set = usePhoneActivityPrefsStore((s) => s.set)
  if (allowed === null) return null
  return (
    <>
      <SettingsBlock title="Neste celular" hint="Vem ligado, mas só funciona depois que você liberar o acesso no Android. Se não quiser mostrar, desligue. Quem vê são seus amigos e quem está nos mesmos servidores que você, menos quem você bloqueou. No status Invisível, ninguém vê.">
        <View style={styles.game}>
          <SwitchRow title="Mostrar o jogo que estou jogando" description="Os outros veem o nome do jogo e há quanto tempo você joga." value={on} onChange={(games) => set({ games })} />
          <Text style={styles.note}>
            Para isso, o Android libera o histórico de uso dos seus apps. A Salinha olha só as últimas horas, procura jogos e descarta o resto aqui mesmo: banco, conversas, namoro, saúde e qualquer app que não seja jogo nunca saem do celular. Quem diz que um app é jogo é quem o criou.
          </Text>
          {on && !allowed ? <PhoneAccessNotice /> : null}
        </View>
      </SettingsBlock>
      {on ? <Choices /> : null}
      <SettingsBlock title="Quando funciona">
        <Text style={styles.note}>Só com a Salinha aberta na tela ou durante uma chamada, mesmo com outro app por cima. Fora disso, ela não lê nada e a sua atividade some. É assim para não gastar bateria.</Text>
        <Text style={styles.note}>Se você estiver no computador e no celular ao mesmo tempo, aparece o jogo do computador. O do celular só passa na frente quando no computador há apenas um aplicativo aberto.</Text>
      </SettingsBlock>
    </>
  )
}

const styles = StyleSheet.create({
  game: { gap: spacing.sm },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
