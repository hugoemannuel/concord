import { readFileSync } from 'node:fs'
import path from 'node:path'

// As regras do XP são conferidas com o backend no desktop; aqui basta a cópia ser igual.
const read = (file: string): string => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')

it.each(['levels/lib/voiceXpRules.ts', 'levels/lib/voiceXpExplain.ts', 'serverlevel/lib/serverXpRules.ts'])(
  '%s é igual ao do desktop',
  (file) => {
    const mobile = read(path.join(__dirname, '../..', file))
    const desktop = read(path.join(__dirname, '../../../../../frontend/src/renderer/src/features', file))
    const [header, ...rest] = mobile.split('\n')
    expect(header).toMatch(/^\/\/ Cópia do desktop/)
    expect(rest.join('\n')).toBe(desktop)
  }
)
