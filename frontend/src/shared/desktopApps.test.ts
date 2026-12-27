import { describe, expect, it } from 'vitest'
import {
  DESKTOP_APPS,
  appAccent,
  appForProcess,
  detectDesktopApp
} from './desktopApps'

describe('desktopApps', () => {
  it('reconhece os aplicativos desktop no Windows sem diferenciar maiúsculas', () => {
    expect(appForProcess('Code.exe', 'win32')?.name).toBe('Visual Studio Code')
    expect(appForProcess('Code - Insiders.exe', 'win32')?.name).toBe('Visual Studio Code')
    expect(appForProcess('devenv.exe', 'win32')?.name).toBe('Visual Studio')
    expect(appForProcess('Antigravity.exe', 'win32')?.name).toBe('Antigravity')
    expect(appForProcess('OpenCode.exe', 'win32')?.name).toBe('OpenCode')
    expect(appForProcess('Codex.exe', 'win32')?.name).toBe('Codex')
    expect(appForProcess('Claude.exe', 'win32')?.name).toBe('Claude')
    expect(appForProcess('Orca.exe', 'win32')?.name).toBe('Orca')
  })

  it('reconhece os aplicativos desktop no Linux', () => {
    expect(appForProcess('code', 'linux')?.name).toBe('Visual Studio Code')
    expect(appForProcess('code-insiders', 'linux')?.name).toBe('Visual Studio Code')
    expect(appForProcess('antigravity', 'linux')?.name).toBe('Antigravity')
    expect(appForProcess('antigravity-app', 'linux')?.name).toBe('Antigravity')
    expect(appForProcess('opencode-desktop', 'linux')?.name).toBe('OpenCode')
    expect(appForProcess('opencode-deskto', 'linux')?.name).toBe('OpenCode')
    expect(appForProcess('opencode', 'linux')?.name).toBe('OpenCode')
    expect(appForProcess('codex', 'linux')?.name).toBe('Codex')
    expect(appForProcess('codex-desktop', 'linux')?.name).toBe('Codex')
    expect(appForProcess('claude-desktop', 'linux')?.name).toBe('Claude')
    expect(appForProcess('claude', 'linux')?.name).toBe('Claude')
    expect(appForProcess('orca-ide', 'linux')?.name).toBe('Orca')
    expect(appForProcess('stably-orca', 'linux')?.name).toBe('Orca')
  })

  it('não confunde o leitor de tela orca do GNOME no Linux com o Orca IDE', () => {
    expect(appForProcess('orca', 'linux')).toBeUndefined()
  })

  it('ignora processos fora do catálogo', () => {
    expect(appForProcess('notepad.exe', 'win32')).toBeUndefined()
    expect(detectDesktopApp(['explorer.exe', 'chrome.exe'], 'win32')).toBeUndefined()
    expect(detectDesktopApp(['systemd', 'bash'], 'linux')).toBeUndefined()
  })

  it('devolve o primeiro app encontrado', () => {
    expect(detectDesktopApp(['chrome.exe', 'Claude.exe', 'Code.exe'], 'win32')?.name).toBe('Claude')
    expect(detectDesktopApp(['bash', 'antigravity', 'code'], 'linux')?.name).toBe('Antigravity')
  })

  it('não repete executáveis ou processos entre apps e mantém tudo em minúsculas', () => {
    const winExes = DESKTOP_APPS.flatMap((app) => app.winExes)
    expect(new Set(winExes).size).toBe(winExes.length)
    expect(winExes.every((exe) => exe === exe.toLowerCase())).toBe(true)

    const linuxProcs = DESKTOP_APPS.flatMap((app) => app.linuxProcs)
    expect(new Set(linuxProcs).size).toBe(linuxProcs.length)
    expect(linuxProcs.every((proc) => proc === proc.toLowerCase())).toBe(true)
  })

  it('devolve a cor pelo nome', () => {
    expect(appAccent('Visual Studio Code')).toBe('#007acc')
    expect(appAccent('Outro')).toBeUndefined()
  })
})
