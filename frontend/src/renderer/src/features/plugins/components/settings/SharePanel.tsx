import { useState } from 'react'
import { copyText } from '../../../../shared/lib/clipboard'
import Button from '../../../../shared/ui/Button'
import { CopyIcon, TrashIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { Toggle } from '../../../settings/components/Toggle'
import { cancelListing, requestListing, setPluginLink } from '../../api/authoring'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import { listingView } from '../../lib/listing'
import { pluginLink } from '../../lib/pluginLink'
import { useMyPluginsStore } from '../../store/myPluginsStore'
import { usePluginEditorStore } from '../../store/pluginEditorStore'
import ConfirmModal from './ConfirmModal'
import InstallPluginModal from './InstallPluginModal'

/** Roda a mudança e guarda a ficha que o servidor devolveu. */
const update = async (change: Promise<Plugin>): Promise<void> => usePluginEditorStore.getState().setPlugin(await change)

function LinkShare({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const { run } = useAction()
  return (
    <div className="flex flex-col gap-3">
      <Toggle
        title="Quem tem o link pode instalar"
        description="Desligado, só você instala. Quem já instalou continua usando."
        checked={plugin.link_enabled}
        onChange={() => run(() => update(setPluginLink(plugin.id, !plugin.link_enabled)))}
      />
      {plugin.link_enabled && (
        <Button
          variant="secondary"
          icon={CopyIcon}
          className="self-start"
          onClick={() => void copyText(pluginLink(plugin.id))}
        >
          Copiar link
        </Button>
      )}
    </div>
  )
}

function Listing({ plugin, dirty }: { plugin: Plugin; dirty: boolean }): React.JSX.Element {
  const { busy, run } = useAction()
  const { text, action } = listingView(plugin)
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-ds-sm text-secondary">{text}</p>
      {action === 'cancel' && (
        <Button variant="ghost" loading={busy} onClick={() => run(() => update(cancelListing(plugin.id)))}>
          Desistir do pedido
        </Button>
      )}
      {action === 'request' && (
        <Button
          variant="secondary"
          loading={busy}
          disabled={dirty}
          title={dirty ? 'Salve antes de pedir' : undefined}
          onClick={() => run(() => update(requestListing(plugin.id)))}
        >
          {plugin.status === 'approved' ? 'Mandar a versão nova para o time' : 'Pedir para entrar na vitrine'}
        </Button>
      )}
    </div>
  )
}

function DeletePlugin({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Button variant="danger" icon={TrashIcon} className="self-start" onClick={() => setAsking(true)}>
        Apagar plugin
      </Button>
      {asking && (
        <ConfirmModal
          title={`Apagar ${plugin.name}?`}
          text="Ele sai de todos os servidores, com as versões e tudo que guardou. Não dá para desfazer."
          confirm="Apagar"
          onConfirm={async () => {
            await useMyPluginsStore.getState().remove(plugin.id)
            usePluginEditorStore.getState().close()
          }}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  )
}

/** Instalar, mandar o link, pedir a vitrine e apagar. */
export default function SharePanel({ plugin, dirty }: { plugin: Plugin; dirty: boolean }): React.JSX.Element {
  const [installing, setInstalling] = useState(false)
  const removed = plugin.status === 'removed'
  return (
    <section className="flex flex-col gap-6 border-t border-subtle pt-6">
      {!removed && (
        <>
          <div className="flex flex-col items-start gap-3">
            <SectionHeader as="h2">Usar e compartilhar</SectionHeader>
            <Button onClick={() => setInstalling(true)}>Instalar num servidor</Button>
          </div>
          <LinkShare plugin={plugin} />
          <div className="flex flex-col gap-2">
            <SectionHeader as="h2">Vitrine</SectionHeader>
            <Listing plugin={plugin} dirty={dirty} />
          </div>
        </>
      )}
      <DeletePlugin plugin={plugin} />
      {installing && <InstallPluginModal plugin={plugin} onClose={() => setInstalling(false)} />}
    </section>
  )
}
