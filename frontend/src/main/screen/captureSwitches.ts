import { spawn } from 'child_process'
import { existsSync } from 'fs'
import { app, ipcMain } from 'electron'
import { appendLog } from '../app/appLog'
import { keepCaptureTimer } from './captureTimer'
import { readHideCaptureBorder, saveHideCaptureBorder } from './captureBorderPref'
import { chromiumFeatures } from './chromiumFeatures'
import { logGpuStatus } from './gpuLog'
import { readHevcReceiveOff, saveHevcDecodeMark } from './hevcDecodeMark'
import { detectLinuxGpu, linuxGpuLog, nvidiaVideoEnv, videoDriverHint } from './linuxGpu'
import { helperPath } from './screenAudio'

// Janela coberta/minimizada não pode ser tratada como oculta: o Windows marca
// como "ocluída" e o Chromium para de renderizar (a captura congela).
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
// Linux: a placa de vídeo decide as features de VA-API (NVIDIA só com o driver).
const gpu = process.platform === 'linux' ? detectLinuxGpu() : null
// Antes do processo da GPU nascer: ele herda o ambiente.
Object.assign(process.env, nvidiaVideoEnv(gpu, process.env))
// O H.265 recebido não decodificou aqui (ADR 0073): não anunciar para receber.
const hevcOff = readHevcReceiveOff()
// Opt-in no Windows (Issue #665): desligar WGC remove a borda amarela.
export const hideCaptureBorder = process.platform === 'win32' && readHideCaptureBorder()
// Captura WGC + vídeo na placa de vídeo, numa chamada por switch (ver chromiumFeatures).
const features = chromiumFeatures(process.platform, gpu, !hevcOff, hideCaptureBorder)
app.commandLine.appendSwitch('enable-features', features.enable)
app.commandLine.appendSwitch('disable-features', features.disable)

// Diagnóstico: se a placa de vídeo está liberada para codificar/decodificar
// (a lista de bloqueio do Chromium pode desligar por driver).
void app.whenReady().then(() => {
  void logGpuStatus({
    waitGpu: () => app.getGPUInfo('complete'),
    status: () => app.getGPUFeatureStatus(),
    extra: `${linuxGpuLog(gpu)}${hevcOff ? ' hevc_receive=off' : ''}${hideCaptureBorder ? ' capture_border=off' : ''}`,
    log: (message) => appendLog('gpu.log', message)
  })
  keepCaptureTimer({
    platform: process.platform,
    helper: helperPath(),
    pid: process.pid,
    exists: existsSync,
    run: (path, args) => spawn(path, args, { stdio: 'ignore', windowsHide: true }),
    log: (message) => appendLog('gpu.log', message)
  })
})

// Painel da live: o que falta para a placa de vídeo decodificar (null = nada).
ipcMain.handle('screen-share:video-hint', () => videoDriverHint(gpu))
// O H.265 de uma live chegou e não decodificou: vale na próxima abertura.
ipcMain.on('screen-share:hevc-decode-failed', () => saveHevcDecodeMark())
// Preferência de ocultar borda amarela ao transmitir (Windows, vale no próximo boot).
ipcMain.handle('screen-share:capture-border-get', () => ({
  saved: process.platform === 'win32' && readHideCaptureBorder(),
  active: hideCaptureBorder
}))
ipcMain.handle('screen-share:capture-border-set', (_event, enabled: unknown) => {
  if (process.platform !== 'win32' || typeof enabled !== 'boolean') return false
  return saveHideCaptureBorder(enabled)
})
