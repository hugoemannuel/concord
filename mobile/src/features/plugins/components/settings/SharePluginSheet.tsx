// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/settings/SharePanel.tsx): fora do editor, numa folha.
import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { copyText } from '../../../../shared/lib/copyText'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { cancelListing, requestListing, setPluginLink } from '../../api/authoring'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import { listingView } from '../../lib/listing'
import { orToast } from '../../lib/pluginErrors'
import { pluginLink } from '../../lib/pluginLink'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { InstallPluginSheet } from '../InstallPlugin'

/** Roda a mudança e guarda a ficha que o servidor devolveu. */
const update = async (change: Promise<Plugin>): Promise<void> => useMyPluginsStore.getState().replace(await change)

function LinkShare({ plugin }: { plugin: Plugin }) {
  const { busy, run } = useAction()
  return (
    <>
      <SwitchRow
        title="Quem tem o link pode instalar"
        description="Desligado, só você instala. Quem já instalou continua usando."
        value={plugin.link_enabled}
        disabled={busy}
        onChange={(on) => run(() => update(setPluginLink(plugin.id, on)))}
      />
      {plugin.link_enabled ? <Button title="Copiar link" variant="secondary" onPress={() => void copyText(pluginLink(plugin.id), 'Copiado.')} /> : null}
    </>
  )
}

function Listing({ plugin }: { plugin: Plugin }) {
  const { busy, run } = useAction()
  const { text, action } = listingView(plugin)
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        Vitrine
      </Text>
      <Text style={styles.text}>{text}</Text>
      {action === 'cancel' ? <Button title="Desistir do pedido" variant="secondary" loading={busy} onPress={() => run(() => update(cancelListing(plugin.id)))} /> : null}
      {action === 'request' ? (
        <Button
          title={plugin.status === 'approved' ? 'Mandar a versão nova para o time' : 'Pedir para entrar na vitrine'}
          variant="secondary"
          loading={busy}
          onPress={() => run(() => update(requestListing(plugin.id)))}
        />
      ) : null}
    </View>
  )
}

/** Instalar, mandar o link, pedir a vitrine e apagar. */
export function SharePluginSheet({ plugin, onClose }: { plugin: Plugin; onClose: () => void }) {
  const [step, setStep] = useState<'share' | 'install' | 'delete'>('share')
  const back = () => setStep('share')
  if (step === 'install') return <InstallPluginSheet plugin={plugin} onClose={back} />
  if (step === 'delete') {
    // Apagado, a linha sai da lista e leva esta folha junto; falhou, volta para cá.
    const remove = async () => void (await orToast(() => useMyPluginsStore.getState().remove(plugin.id)))
    return (
      <ConfirmSheet title={`Apagar ${plugin.name}?`} confirmLabel="Apagar" onConfirm={remove} onClose={back}>
        Ele sai de todos os servidores, com as versões e tudo que guardou. Não dá para desfazer.
      </ConfirmSheet>
    )
  }
  return (
    <ModalSheet title="Usar e compartilhar" onClose={onClose}>
      {plugin.status === 'removed' ? null : (
        <>
          <Button title="Instalar num servidor" onPress={() => setStep('install')} />
          <LinkShare plugin={plugin} />
          <Listing plugin={plugin} />
        </>
      )}
      <Button title="Apagar plugin" variant="danger" onPress={() => setStep('delete')} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textSecondary, fontSize: fontSize.sm, lineHeight: 20 }
})
