// Bancada da live: um Electron que transmite pelo Chromium (o caminho antigo do
// app) ou assiste, com os mesmos switches do app. O papel e o cenário vêm em
// BANCADA (JSON); o resultado sai numa linha "RESULTADO {...}" no stdout.
const { app, BrowserWindow, desktopCapturer, ipcMain, session, screen } = require('electron')
const { appendFileSync, writeFileSync } = require('fs')
const { join } = require('path')

const cenario = JSON.parse(process.env.BANCADA)
app.setPath('userData', cenario.perfil)
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
app.commandLine.appendSwitch('enable-features', cenario.features.enable)
app.commandLine.appendSwitch('disable-features', cenario.features.disable)
if (cenario.semPlaca) app.commandLine.appendSwitch('disable-accelerated-video-encode')
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required')

const cpu = () =>
  app.getAppMetrics().reduce((soma, p) => soma + (p.cpu.cumulativeCPUUsage ?? 0), 0)

app.whenReady().then(async () => {
  session.defaultSession.setDisplayMediaRequestHandler(async (_pedido, responder) => {
    const fontes = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })
    const alvo = fontes.find((f) => f.id.startsWith(`window:${cenario.hwnd}:`))
    responder(alvo ? { video: alvo } : {})
  })
  ipcMain.handle('cenario', () => cenario)
  ipcMain.handle('cpu', cpu)
  ipcMain.on('log', (_e, linha) => console.log(linha))
  ipcMain.on('quadros', (_e, bytes) => appendFileSync(cenario.dump, Buffer.from(bytes)))
  ipcMain.on('resultado', (_e, resultado) => {
    console.log(`RESULTADO ${JSON.stringify(resultado)}`)
    if (cenario.papel === 'assiste') app.exit(0)
  })
  if (cenario.dump) writeFileSync(cenario.dump, '')
  // Num segundo monitor, se houver: a janela de teste cobre o principal.
  const area = (screen.getAllDisplays().find((d) => d.bounds.x !== 0) ?? screen.getPrimaryDisplay()).workArea
  const janela = new BrowserWindow({
    x: area.x + 40,
    y: area.y + 40,
    width: 960,
    height: 580,
    show: false,
    webPreferences: { preload: join(__dirname, 'preload.cjs'), backgroundThrottling: false }
  })
  janela.webContents.on('console-message', (e) => {
    if (e.level === 'error') console.log(`[${cenario.papel}] ${e.message}`)
  })
  await janela.loadFile(join(cenario.pagina, 'pagina.html'), { query: { papel: cenario.papel } })
  // Quem só recebe fica escondido: por cima do jogo, mudaria como o Windows o mostra.
  if (cenario.descartar) return
  janela.setAlwaysOnTop(true)
  janela.showInactive()
})
app.on('window-all-closed', () => app.exit(0))
