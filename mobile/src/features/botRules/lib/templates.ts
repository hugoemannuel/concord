// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/templates.ts): mantenha os dois iguais.
import type { BotRule } from '../api/rules'
import { freeCommand, newButtonId, NO_CONDITIONS } from './draft'
import type { Places } from './places'

// Regras prontas. Cada modelo diz o que precisa (canal, cargo) e monta as regras.

export interface TemplateChoice {
  channelId: string
  roleId: string
}

export interface RuleTemplate {
  id: string
  title: string
  description: string
  needs: ('channel' | 'role')[]
  /** Nomes de canal que combinam, do melhor para o pior. */
  channelHint?: RegExp
  /** O bot precisa ler as mensagens. */
  reads?: boolean
  /** O que falta fazer depois de adicionar. */
  after?: (rules: BotRule[]) => string
  build: (choice: TemplateChoice, taken: BotRule[]) => BotRule[]
}

const base = { enabled: true, conditions: NO_CONDITIONS }

const useCommand = (rules: BotRule[], what: string): string =>
  `Escreva /${rules.find((r) => r.trigger.type === 'command')?.trigger.name} no canal ${what}.`

export const TEMPLATES: RuleTemplate[] = [
  {
    id: 'boas-vindas',
    title: 'Boas-vindas',
    description: 'Recebe quem entra com uma mensagem.',
    needs: ['channel'],
    channelHint: /boas|bem-?vind|entrada|geral|chat|papo/i,
    build: ({ channelId }) => [
      {
        ...base,
        name: 'Boas-vindas',
        trigger: { type: 'member_join' },
        actions: [
          {
            type: 'send_message',
            channel_id: channelId,
            content: 'Oi, {usuario}! Que bom ter você em **{servidor}**. Agora somos {servidor.membros}.'
          }
        ]
      }
    ]
  },
  {
    id: 'regras',
    title: 'Regras do servidor',
    description: 'O comando /regras mostra as regras num cartão.',
    needs: [],
    after: (rules) => useCommand(rules, 'em que você quer mostrar as regras'),
    build: (_, taken) => [
      {
        ...base,
        name: 'Regras do servidor',
        trigger: { type: 'command', name: freeCommand(taken, 'regras'), description: 'Mostra as regras do servidor' },
        actions: [
          {
            type: 'reply',
            embeds: [
              {
                title: 'Regras de {servidor}',
                color: '#5865f2',
                description:
                  '**1.** Trate todo mundo com respeito.\n**2.** Nada de spam nem de golpe.\n**3.** Cada assunto no seu canal.\n**4.** Precisou de ajuda? Chame a moderação.'
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'cargo-por-botao',
    title: 'Cargo por botão',
    description: 'Quem toca no botão ganha o cargo; tocando de novo, sai.',
    needs: ['role'],
    after: (rules) => useCommand(rules, 'em que o botão vai ficar'),
    build: ({ roleId }, taken) => {
      const button = newButtonId()
      return [
        {
          ...base,
          name: 'Mostrar o botão do cargo',
          trigger: { type: 'command', name: freeCommand(taken, 'cargos'), description: 'Mostra o botão para pegar o cargo' },
          actions: [
            {
              type: 'reply',
              content: 'Toque no botão para pegar o cargo. Para tirar, toque de novo.',
              components: [{ type: 1, components: [{ type: 2, style: 1, label: 'Quero o cargo', custom_id: button }] }]
            }
          ]
        },
        {
          ...base,
          name: 'Dar o cargo pelo botão',
          trigger: { type: 'button', custom_id: button },
          actions: [{ type: 'toggle_role', role_id: roleId }]
        }
      ]
    }
  },
  {
    id: 'ticket',
    title: 'Ticket',
    description: 'Um botão abre um canal só da pessoa e da equipe.',
    needs: [],
    after: (rules) => useCommand(rules, 'em que o botão vai ficar'),
    build: (_, taken) => {
      const [open, ask, close] = [newButtonId(), newButtonId(), newButtonId()]
      return [
        {
          ...base,
          name: 'Mostrar o botão de ticket',
          conditions: { ...NO_CONDITIONS, managers_only: true },
          trigger: { type: 'command', name: freeCommand(taken, 'painel'), description: 'Põe neste canal o botão de abrir ticket' },
          actions: [
            {
              type: 'reply',
              embeds: [
                {
                  title: 'Precisa de ajuda?',
                  color: '#5865f2',
                  description: 'Toque no botão para falar com a equipe. Abre um canal que só você e ela veem.'
                }
              ],
              components: [{ type: 1, components: [{ type: 2, style: 1, label: 'Abrir ticket', custom_id: open }] }]
            }
          ]
        },
        {
          ...base,
          name: 'Abrir o ticket',
          trigger: { type: 'button', custom_id: open },
          actions: [
            {
              type: 'open_ticket',
              content: 'Oi, {usuario}! Conte aqui o que você precisa e a equipe já responde.',
              components: [{ type: 1, components: [{ type: 2, style: 2, label: 'Fechar ticket', custom_id: ask }] }]
            }
          ]
        },
        {
          ...base,
          name: 'Perguntar antes de fechar',
          trigger: { type: 'button', custom_id: ask },
          actions: [
            {
              type: 'reply',
              ephemeral: true,
              content: 'Fechar este ticket? O canal e as mensagens dele são apagados para todo mundo.',
              components: [{ type: 1, components: [{ type: 2, style: 4, label: 'Fechar e apagar', custom_id: close }] }]
            }
          ]
        },
        { ...base, name: 'Fechar o ticket', trigger: { type: 'button', custom_id: close }, actions: [{ type: 'close_ticket' }] }
      ]
    }
  },
  {
    id: 'resposta-automatica',
    title: 'Resposta automática',
    description: 'Responde quando alguém escreve “bom dia”.',
    needs: [],
    reads: true,
    build: () => [
      {
        ...base,
        name: 'Bom dia',
        conditions: { ...NO_CONDITIONS, cooldown_seconds: 60 },
        trigger: { type: 'message', match: 'contains', text: 'bom dia' },
        actions: [
          {
            type: 'random_reply',
            options: ['Bom dia, {usuario.nome}!', 'Bom dia! Já tomou café?', 'Bom dia, {usuario.nome}! Bora?']
          }
        ]
      }
    ]
  },
  {
    id: 'sorteio',
    title: 'Sorteio',
    description: 'O comando /sorteio escolhe alguém do servidor.',
    needs: [],
    build: (_, taken) => [
      {
        ...base,
        name: 'Sorteio',
        conditions: { ...NO_CONDITIONS, cooldown_seconds: 10 },
        trigger: {
          type: 'command',
          name: freeCommand(taken, 'sorteio'),
          description: 'Sorteia alguém do servidor',
          options: [{ name: 'premio', description: 'O que a pessoa ganha', type: 'string', required: true, max: 200 }]
        },
        // design-allow: emoji no texto da mensagem (conteúdo)
        actions: [{ type: 'reply', content: '🎉 {membro.aleatorio} ganhou **{opcao.premio}**!' }]
      }
    ]
  },
  {
    id: 'lembrete-diario',
    title: 'Lembrete diário',
    description: 'Manda uma mensagem todo dia na mesma hora.',
    needs: ['channel'],
    channelHint: /lembrete|agenda|aviso|geral|chat|papo/i,
    build: ({ channelId }) => [
      {
        ...base,
        name: 'Lembrete diário',
        trigger: { type: 'schedule', daily_at: '09:00' },
        actions: [{ type: 'send_message', channel_id: channelId, content: 'Bom dia! Lembrete de hoje: beber água.' }]
      }
    ]
  },
  {
    id: 'contador',
    title: 'Contador',
    description: 'O comando /gol soma mais um e mostra o total.',
    needs: [],
    build: (_, taken) => [
      {
        ...base,
        name: 'Contador',
        conditions: { ...NO_CONDITIONS, cooldown_seconds: 5 },
        trigger: { type: 'command', name: freeCommand(taken, 'gol'), description: 'Soma um gol' },
        actions: [{ type: 'reply', content: 'Gol! Já são **{contador:gols}**.' }]
      }
    ]
  }
]

/** Canal e cargo já escolhidos: o canal de nome mais parecido, ou o primeiro. */
export function defaultChoice(template: RuleTemplate, places: Places | null): TemplateChoice {
  const channels = places?.channels ?? []
  const words = template.channelHint?.source.split('|') ?? []
  const match = words.map((w) => channels.find((c) => new RegExp(w, 'i').test(c.name))).find(Boolean)
  return { channelId: (match ?? channels[0])?.id ?? '', roleId: places?.roles[0]?.id ?? '' }
}

/** O que falta para usar o modelo ('' = nada). */
export function missingFor(template: RuleTemplate, choice: TemplateChoice): string {
  if (template.needs.includes('channel') && !choice.channelId) return 'Escolha um servidor com um canal de texto.'
  if (template.needs.includes('role') && !choice.roleId) return 'Crie um cargo no servidor antes de usar este modelo.'
  return ''
}
