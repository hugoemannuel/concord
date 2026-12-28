import { AppState } from 'react-native'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { fetchUpdateManifest } from '../api/updateManifest'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { cleanupApks, downloadApk, openInstaller } from './apkInstaller'
import { decideAction, shouldCheck, type UpdateAction, type UpdateManifest } from './appUpdate'
import { installedVersionCode, isDevBuild } from './installedVersion'

const store = () => useAppUpdateStore.getState()

/**
 * Abre o instalador com o APK baixado, mas nunca por cima de uma chamada nem com o app em segundo plano (o
 * Android barra abrir tela de fora): fica guardado e tenta de novo quando a chamada acaba ou o app volta.
 */
export function installWhenFree(): void {
  const uri = store().readyUri
  if (!uri || useCallSessionStore.getState().phase !== 'idle' || AppState.currentState !== 'active') return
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

/** Confere o android.json: ao abrir o app baixa sozinho; com ele aberto, oferece. Versão obrigatória bloqueia. */
export async function checkForUpdate(coldStart: boolean, now = Date.now()): Promise<void> {
  if (isDevBuild() || !shouldCheck(store().lastCheckAt, now, coldStart)) return
  store().markChecked(now)
  const remote = await fetchUpdateManifest()
  const action = decideAction({ installed: installedVersionCode(), remote, coldStart, dismissedVersion: store().dismissedVersion })
  if (remote) cleanupApks(action === 'none' ? null : remote.versionCode)
  if (remote) await follow(action, remote, coldStart)
}

async function follow(action: UpdateAction, remote: UpdateManifest, coldStart: boolean): Promise<void> {
  if (action === 'offer') store().setOffer(remote)
  if (action === 'require') store().setRequired(remote)
  if (action === 'download' || (action === 'require' && coldStart)) await startDownload(remote)
}

/** "Atualizar agora" da atualização obrigatória (também tenta de novo depois de uma falha). */
export function startRequiredUpdate(): void {
  const { required } = store()
  if (required) void startDownload(required)
}

/** "Atualizar" no aviso. */
export function acceptOffer(): void {
  const offer = store().offer
  if (!offer || store().status === 'downloading') return
  store().setOffer(null)
  void startDownload(offer)
}

export type ManualCheck = 'dev' | 'unavailable' | 'latest' | 'downloading'

/** "Procurar atualização" das Configurações: confere agora (sem o intervalo) e, havendo versão nova, já baixa. */
export async function checkNow(): Promise<ManualCheck> {
  if (isDevBuild()) return 'dev'
  store().markChecked(Date.now())
  const remote = await fetchUpdateManifest().catch(() => null)
  if (!remote) return 'unavailable'
  const installed = installedVersionCode()
  if (installed !== null && remote.versionCode <= installed) return 'latest'
  void startDownload(remote)
  return 'downloading'
}
