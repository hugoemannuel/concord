import { remainingText, type ServerLevelProgress } from '../lib/serverLevel'
import ServerXpRules from './ServerXpRules'

/** Conteúdo do cartão de explicação: quanto falta e como o servidor ganha XP. */
function ServerXpExplain({ progress }: { progress: ServerLevelProgress }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-sm text-normal">{remainingText(progress)}</p>
      <ServerXpRules level={progress.level} />
    </div>
  )
}

export default ServerXpExplain
