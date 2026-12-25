const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('bancada', {
  cenario: () => ipcRenderer.invoke('cenario'),
  cpu: () => ipcRenderer.invoke('cpu'),
  log: (linha) => ipcRenderer.send('log', String(linha)),
  quadros: (bytes) => ipcRenderer.send('quadros', bytes),
  resultado: (r) => ipcRenderer.send('resultado', r)
})
