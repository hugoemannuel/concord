import { useCallSessionStore } from '../../call/store/callSessionStore'
import { fetchUpdateManifest } from '../api/updateManifest'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { downloadApk, openInstaller } from './apkInstaller'
import { decideAction, shouldCheck, type UpdateManifest } from './appUpdate'
import { installedVersionCode } from './installedVersion'

const store = () => useAppUpdateStore.getState()

/** Abre o instalador com o APK baixado, mas nunca por cima de uma chamada (espera ela acabar). */
export function installWhenFree(): void {
  const uri = store().readyUri
  if (!uri || useCallSessionStore.getState().phase !== 'idle') return
  store().setReady(null)
  void openInstaller(uri).catch(() => store().setStatus('failed'))
}

/** Baixa o APK da versão (um download por vez) e segue para o instalador. */
export async function startDownload(manifest: UpdateManifest): Promise<void> {
  if (store().status === 'downloading') return
  store().setStatus('downloading')
  try {
    store().setReady(await downloadApk(manifest))
    installWhenFree()
  } catch {
    store().setStatus('failed')
  }
}

/** Confere o android.json: ao abrir o app baixa sozinho; com ele aberto, oferece. */
export async function checkForUpdate(coldStart: boolean, now = Date.now()): Promise<void> {
  if (!shouldCheck(store().lastCheckAt, now, coldStart)) return
  store().markChecked(now)
  const remote = await fetchUpdateManifest()
  const action = decideAction({ installed: installedVersionCode(), remote, coldStart, dismissedVersion: store().dismissedVersion })
  if (action === 'download' && remote) await startDownload(remote)
  if (action === 'offer') store().setOffer(remote)
}

/** "Atualizar" no aviso. */
export function acceptOffer(): void {
  const offer = store().offer
  if (!offer || store().status === 'downloading') return
  store().setOffer(null)
  void startDownload(offer)
}
