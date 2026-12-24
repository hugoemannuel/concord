import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PLUGIN_ICONS } from '../../api/plugins'
import { BRIDGE_METHODS } from '../bridge/methods'
import { PLUGIN_PERMISSIONS } from '../permissions'
import { PLUGIN_TEMPLATES } from '../templates/templates'
import { buildAiEditPrompt, buildAiPrompt } from './prompt'
import { detectPermissions, parsePluginSource, sourceNotes } from './source'

const sdk = readFileSync(resolve(__dirname, '../../../../../../../../site/dev/salinha-plugin.js'), 'utf8')

describe('buildAiPrompt', () => {
  const prompt = buildAiPrompt('  um bolão da turma  ')

  it('termina com o pedido da pessoa', () => {
    expect(prompt.endsWith('## O que o plugin deve fazer\n\num bolão da turma\n')).toBe(true)
    expect(buildAiPrompt('  ')).toContain('escolha você')
  })

  it('explica toda permissão, todo ícone e tudo que o SDK oferece', () => {
    for (const p of PLUGIN_PERMISSIONS) expect(prompt).toContain(`- "${p}":`)
    for (const i of PLUGIN_ICONS) expect(prompt).toContain(i)
    for (const call of [
      'pronto', 'contexto()', 'tema', 'aoMudarTema(', 'mensagens.enviar(', 'mensagens.aoReceber(', 'aviso(', 'tamanho(',
      ...['ler', 'gravar', 'apagar', 'mudar', 'aoMudar'].map((m) => `armazenamento.${m}(`)
    ]) {
      expect(prompt, call).toContain(`salinha.${call}`)
    }
  })

  it('as cores do prompt são as que o SDK cria', () => {
    const names = [...new Set([...prompt.matchAll(/--salinha-([a-z-]+)/g)].map((m) => m[1]))]
    expect(names).toHaveLength(9)
    for (const n of names) expect(sdk).toMatch(new RegExp(`^\\s+'?${n}'?: `, 'm'))
  })

  it('o SDK só chama métodos que o app conhece, e todos eles', () => {
    const called = [...new Set([...sdk.matchAll(/pedir\('([^']+)'/g)].map((m) => m[1]))].sort()
    expect(called).toEqual(Object.keys(BRIDGE_METHODS).sort())
  })

  it('o exemplo da primeira linha é lido pelo app', () => {
    const line = prompt.split('\n').find((l) => l.startsWith('<!-- salinha-plugin')) ?? ''
    expect(parsePluginSource(`${line}\n<!doctype html><p>oi</p>`)).toMatchObject({
      name: 'Até 40 letras',
      icon: 'enquete',
      permissions: ['contexto', 'armazenamento']
    })
  })

  it('para mudar um plugin, leva o código de hoje', () => {
    expect(buildAiEditPrompt('mude a cor', '<p>oi</p>')).toMatch(/mude a cor[\s\S]*```html\n<p>oi<\/p>\n```/)
  })
})

describe('parsePluginSource', () => {
  const manifest = '<!-- salinha-plugin {"nome":"Bolão","descricao":"Palpites","icone":"bola","permissoes":["avisos","root"]} -->'

  it('resposta com conversa em volta e bloco de código', () => {
    const got = parsePluginSource(
      `Claro! Aqui está:\n\n\`\`\`html\n${manifest}\n<!doctype html><title>x</title><script>salinha.contexto()</script>\n\`\`\`\nEspero que goste <3`
    )
    expect(got).toEqual({
      html: '<!doctype html><title>x</title><script>salinha.contexto()</script>',
      name: 'Bolão',
      description: 'Palpites',
      icon: 'bola',
      permissions: ['contexto', 'avisos']
    })
  })

  it('sem bloco: começa no primeiro "<"', () => {
    expect(parsePluginSource('Pronto:\n<!doctype html><p>oi</p>')?.html).toBe('<!doctype html><p>oi</p>')
  })

  it('bloco cortado no fim e mais de um bloco: fica o maior com HTML', () => {
    expect(parsePluginSource('```css\n<a{}\n```\n```html\n<!doctype html><p>inteiro</p>')?.html).toBe(
      '<!doctype html><p>inteiro</p>'
    )
  })

  it('sem ficha: nome do título; ficha estragada não derruba', () => {
    expect(parsePluginSource('<title> Meu jogo </title><p>oi</p>')).toMatchObject({ name: 'Meu jogo', icon: 'quebra-cabeca' })
    expect(parsePluginSource('<!-- salinha-plugin {nome: x} --><p>oi</p>')).toMatchObject({ name: '', permissions: [] })
  })

  it('nome e descrição longos são cortados no limite', () => {
    const long = JSON.stringify({ nome: 'é'.repeat(50), descricao: 'a'.repeat(200) })
    const got = parsePluginSource(`<!-- salinha-plugin ${long} --><p>oi</p>`)
    expect([got?.name.length, got?.description.length]).toEqual([40, 120])
  })

  it.each(['', 'não consegui fazer', '3 < 5', manifest])('sem página dentro: null (%s)', (t) =>
    expect(parsePluginSource(t)).toBeNull()
  )
})

describe('detectPermissions', () => {
  it.each([
    ['salinha.mensagens.enviar("a")', ['mensagens.enviar']],
    ['const { mensagens } = salinha; mensagens.aoReceber(f)', ['mensagens.ler']],
    ['salinha\n  .armazenamento.ler("a")', ['armazenamento']],
    ['salinha.aviso("a")', ['avisos']],
    ['<img src="https://x.test/a.png">', ['internet']],
    ['await fetch(url)', ['internet']],
    ['<svg xmlns="http://www.w3.org/2000/svg">', []],
    ['<script src="https://salinha.bhrx.com.br/dev/salinha-plugin.js"></script>', []]
  ])('%s', (code, expected) => expect(detectPermissions(code)).toEqual(expected))
})

describe('sourceNotes', () => {
  it('avisa do que não funciona num plugin', () => {
    expect(sourceNotes('localStorage.setItem("a", 1); alert("oi")')).toHaveLength(2)
    expect(sourceNotes('if (window.confirm("?")) x()')).toHaveLength(1)
    expect(sourceNotes('salinha.aviso("oi"); dialogo.prompt("x"); myalert(1)')).toEqual([])
  })
})

describe('modelos prontos', () => {
  it('são três, com ficha completa e só as permissões que o código usa', () => {
    expect(PLUGIN_TEMPLATES.map((t) => t.id)).toEqual(['enquete', 'cronometro', 'sorteio'])
    for (const t of PLUGIN_TEMPLATES) {
      expect(t.name && t.description, t.id).toBeTruthy()
      expect(detectPermissions(t.html), t.id).toEqual(t.permissions)
      expect(t.permissions).not.toContain('internet')
      expect(sourceNotes(t.html), t.id).toEqual([])
      expect(t.html, t.id).not.toContain('innerHTML')
      expect(t.html.startsWith('<!doctype html>'), t.id).toBe(true)
    }
  })
})
