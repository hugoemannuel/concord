import Modal from '../../../../shared/ui/Modal'
import type { Plugin } from '../../api/plugins'
import InstallPlugin from '../InstallPlugin'

/** Instalar um plugin num servidor, a partir da lista ou da vitrine. */
export default function InstallPluginModal({
  plugin,
  onClose
}: {
  plugin: Plugin
  onClose: () => void
}): React.JSX.Element {
  return (
    <Modal open title={`Instalar ${plugin.name}`} onClose={onClose}>
      <InstallPlugin plugin={plugin} />
    </Modal>
  )
}
