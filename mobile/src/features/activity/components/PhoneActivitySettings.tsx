import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { usePhoneAccess } from '../hooks/usePhoneAccess'
import type { PhoneAccess } from '../lib/phoneActivity'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'
import { PhoneAccessNotice } from './PhoneAccessNotice'

interface KindProps {
  kind: keyof PhoneAccess
  title: string
  /** O que os outros veem. */
  shown: string
  /** O que a Salinha lê neste celular. */
  read: string
  allowed: boolean
}

function KindBlock({ kind, title, shown, read, allowed }: KindProps) {
  const on = usePhoneActivityPrefsStore((s) => s.prefs[kind])
  const set = usePhoneActivityPrefsStore((s) => s.set)
  return (
    <View style={styles.kind}>
      <SwitchRow title={title} description={shown} value={on} onChange={(value) => set({ [kind]: value })} />
      <Text style={styles.note}>{read}</Text>
      {on && !allowed ? <PhoneAccessNotice kind={kind} /> : null}
    </View>
  )
}

/** Como o que está ligado aparece, e o que já foi reconhecido neste celular. */
function Choices() {
  const prefs = usePhoneActivityPrefsStore((s) => s.prefs)
  const { set, switchItem } = usePhoneActivityPrefsStore.getState()
  if (!prefs.games && !prefs.music) return null
  return (
    <>
      <SettingsBlock title="Como aparece">
        <SwitchRow title="Mostrar o tempo" description="Há quanto tempo você joga e em que ponto a música está." value={prefs.showTime} onChange={(showTime) => set({ showTime })} />
        {prefs.music ? <SwitchRow title="Mostrar a música e o artista" description="Desligado, aparece só “Ouvindo Spotify”." value={prefs.showTrack} onChange={(showTrack) => set({ showTrack })} /> : null}
        <SwitchRow
          title="Mostrar na hora o que for novo"
          description="Desligado, um jogo ou player reconhecido pela primeira vez fica escondido até você ligar na lista."
          value={prefs.newItemsShown}
          onChange={(newItemsShown) => set({ newItemsShown })}
        />
      </SettingsBlock>
      {prefs.items.length > 0 ? (
        <SettingsBlock title="Reconhecidos neste celular" hint="Desligue o que você não quer mostrar.">
          {prefs.items.map(({ kind, name, on }) => (
            <SwitchRow key={`${kind}:${name}`} title={name} description={kind === 'jogo' ? 'Jogo' : 'Música'} value={on} onChange={(value) => switchItem(kind, name, value)} />
          ))}
        </SettingsBlock>
      ) : null}
    </>
  )
}

/** Configurações → Atividade → Neste celular (ADR 0164): vem ligado, mas só vale com o acesso do Android. */
export function PhoneActivitySettings() {
  const access = usePhoneAccess()
  if (!access) return null
  return (
    <>
      <SettingsBlock title="Neste celular" hint="Vem ligado, mas só funciona depois que você liberar o acesso no Android. Desligue o que não quiser mostrar. Quem vê são seus amigos e quem está nos mesmos servidores que você, menos quem você bloqueou. No status Invisível, ninguém vê.">
        <KindBlock
          kind="games"
          title="Mostrar o jogo que estou jogando"
          shown="Os outros veem o nome do jogo e há quanto tempo você joga."
          read="Para isso, o Android libera o histórico de uso dos seus apps. A Salinha olha só as últimas horas, procura jogos e descarta o resto aqui mesmo: banco, conversas, namoro, saúde e qualquer app que não seja jogo nunca saem do celular. Quem diz que um app é jogo é quem o criou."
          allowed={access.games}
        />
        <KindBlock
          kind="music"
          title="Mostrar a música que estou ouvindo"
          shown="Os outros veem a música, o artista e o player."
          read="O Android só mostra a música tocando a quem tem acesso às notificações. A Salinha não lê, não guarda e não envia nenhuma notificação: ela pede ao Android para não receber nenhuma e olha só o que toca no Spotify, YouTube Music, Deezer, Apple Music, Amazon Music, TIDAL, SoundCloud e Samsung Music."
          allowed={access.music}
        />
      </SettingsBlock>
      <Choices />
      <SettingsBlock title="Quando funciona">
        <Text style={styles.note}>Só com a Salinha aberta na tela ou durante uma chamada, mesmo com outro app por cima. Fora disso, ela não lê nada e a sua atividade some. É assim para não gastar bateria.</Text>
        <Text style={styles.note}>Se você estiver no computador e no celular ao mesmo tempo, aparece o jogo e a música do computador. O jogo do celular só passa na frente quando no computador há apenas um aplicativo aberto.</Text>
      </SettingsBlock>
    </>
  )
}

const styles = StyleSheet.create({
  kind: { gap: spacing.sm },
  note: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
