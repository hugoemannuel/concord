/* eslint-disable @typescript-eslint/explicit-function-return-type -- JavaScript puro: roda direto no Node */
// Helper falso para os testes: fala o protocolo do concord-live (um JSON por
// linha) sem capturar nada. O comportamento vem do token do `start`:
// "ok", "mudo" (sem som), "minimiza", "sala" (a sala cai), "morre" ou "trava".
// Roda como processo (`node fakeHelper.mjs`) ou dentro do teste (`speak`).
import { createInterface } from 'node:readline'
import { pathToFileURL } from 'node:url'

const ENCODER = {
  codec: 'h265',
  api: 'nvenc',
  name: 'NVENC',
  hardware: true,
  maxWidth: 8192,
  maxHeight: 8192,
  maxFps: 60
}

/** Atende os comandos de `input`, responde em `output` e sai por `exit(código)`. */
export function speak({ input, output, exit }) {
  const say = (event) => output.write(`${JSON.stringify(event)}\n`)
  const end = (reason) => {
    say({ event: 'ended', reason })
    exit(0)
  }
  const afterStart = {
    mudo: () => {},
    minimiza: () => say({ event: 'source', minimized: true }),
    sala: () => end('disconnected'),
    morre: () => exit(3)
  }
  const commands = {
    start: ({ token, audio, source, ...rest }) => {
      if (token === 'trava') return
      // A ordem do Windows: publica e só depois conta o primeiro quadro.
      say({ event: 'published', codec: 'h265', audio: audio && token !== 'mudo' })
      say({ event: 'capturing', width: 2560, height: 1440 })
      say({ event: 'stats', stats: [{ type: 'eco', source, ...rest }] })
      afterStart[token]?.()
    },
    quality: ({ quality }) => say({ event: 'stats', stats: [{ type: 'eco', quality }] }),
    preview: ({ on }) => on && say({ event: 'preview', jpeg: 'QUJD', width: 640, height: 360 }),
    stop: () => end('stopped')
  }
  const lines = createInterface({ input })
  lines.on('line', (line) => {
    const command = JSON.parse(line)
    commands[command.cmd]?.(command)
  })
  lines.on('close', () => exit(0))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { stdin: input, stdout: output } = process
  if (process.argv.includes('capacidades')) {
    output.write(
      `${JSON.stringify({ event: 'capabilities', supported: true, encoders: [ENCODER] })}\n`
    )
    process.exit(0)
  }
  speak({ input, output, exit: (code) => process.exit(code) })
}
