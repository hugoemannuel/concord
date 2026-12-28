// Cópia do desktop (frontend/src/renderer/src/features/botRules/hooks/useRules.ts): mantenha os dois iguais.
import { useRef } from 'react'
import { useLoad, type Loaded } from '../../bots/hooks/useLoad'
import { getRules, saveRules, type BotRule } from '../api/rules'

export interface RulesOfBot extends Loaded<BotRule[]> {
  /**
   * Muda as regras a partir das que estão no servidor agora (uma IA pode ter mexido
   * com a tela aberta) e guarda o que ele devolveu. O erro sai para quem chamou.
   */
  save: (change: (now: BotRule[]) => BotRule[]) => Promise<BotRule[]>
}

export function useRules(botId: string): RulesOfBot {
  const rules = useLoad(botId, () => getRules(botId))
  // Um salvar por vez: o segundo parte do que o primeiro gravou.
  const queue = useRef<Promise<unknown>>(Promise.resolve())
  const { change } = rules
  const save: RulesOfBot['save'] = (edit) => {
    const run = async (): Promise<BotRule[]> => {
      const saved = await saveRules(botId, edit(await getRules(botId)))
      change(() => saved)
      return saved
    }
    const mine = queue.current.then(run, run)
    queue.current = mine.catch(() => undefined)
    return mine
  }
  return { ...rules, save }
}
