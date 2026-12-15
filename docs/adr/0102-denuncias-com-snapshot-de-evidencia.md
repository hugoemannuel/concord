# 0102. Guardar denúncias de mensagens e perfis com snapshot imutável da evidência e roteamento servidor/Salinha

- Status: proposto
- Data: 2026-12-14

## Contexto

A issue #792 pede duas ferramentas de segurança para a comunidade:

1. **Botão de denunciar mensagem**, permitindo ao usuário escolher enviar para os administradores do servidor ou diretamente para a administração da Salinha.
2. **Botão de denunciar perfil**, para reportar usuários com avatares/banners explícitos ou gore, links suspeitos ou outras informações inapropriadas.

Forças em jogo:

- **Mutabilidade após a denúncia:** o autor denunciado pode editar ou excluir a mensagem, ou trocar o avatar, bio e links do perfil logo depois do envio; se a fila apontar apenas para os IDs vivos, a evidência se perde antes da análise.
- **Privacidade de canais e DMs:** em servidores com canais privados, um moderador ou administrador sem acesso a um canal específico não pode receber vazamentos de mensagens pela fila, e DMs/grupos pertencem exclusivamente ao contexto global da Salinha.
- **Simplicidade operacional:** o backend é um monólito modular Go + Postgres + Hub WebSocket, sem fila externa (Kafka/Redis) ou object lock S3, e não deve ganhar dependências novas sem necessidade real.
- **Segurança na revisão:** moderadores e administradores precisam inspecionar denúncias de conteúdo explícito/gore ou golpes sem abrir imagens choques de surpresa nem clicar acidentalmente em links maliciosos.

## Opções consideradas

1. **Apenas referência viva (`message_id` / `reported_user_id`):** simples e sem JSON extra, mas falha assim que a mensagem é apagada/editada ou o perfil é alterado.
2. **Pipeline externo de Trust & Safety (event bus, object lock em S3, fila com lease em Redis):** resolve mutabilidade e concorrência em escala massiva, mas exige infraestrutura e dependências fora do escopo e da escala da Salinha.
3. **Domínio `internal/report` no Postgres com snapshot imutável em JSONB e roteamento dual (`server` | `salinha`):** no momento da criação da denúncia, o servidor captura o estado completo do alvo em `evidence_snapshot` (`JSONB`) e grava FKs opcionais (`ON DELETE SET NULL`) para referência e ações rápidas; um índice único parcial impede duplicatas abertas por `(reporter, alvo, destino)`; o `UPDATE ... WHERE status = 'open'` resolve concorrência entre administradores; e o Hub WebSocket notifica as filas em tempo real.

## Decisão

Adotar a **opção 3** (Evidence Snapshot em JSONB + roteamento dual `server`/`salinha`), no domínio novo `backend/internal/report`:

- **Snapshot imutável no servidor:** o backend nunca confia nos dados enviados pelo cliente; ao receber uma denúncia de mensagem (exigindo leitura do canal/conversa) ou perfil (exigindo usuário ativo), consulta o estado atual no banco (incluindo texto, anexos/metadados, avatar, banner, bio, links, estilo e, quando no contexto de um servidor, overrides de `memberprofile` e apelido) e serializa tudo em `evidence_snapshot` (`JSONB`).
- **Roteamento por destino (`destination`):**
  - Mensagens em canal de servidor permitem escolher `server` (administradores do servidor) ou `salinha` (time da Salinha).
  - Mensagens em DM ou grupo aceitam apenas `salinha`.
  - Perfis vão para `salinha` por padrão; quando denunciados dentro de um servidor onde ambos são membros, permitem escolher também `server`.
- **Autorização nas filas:**
  - Fila do servidor (`destination = 'server'`): dono do servidor e cargos com `permission.Administrator` (garantindo zero vazamento de canais privados para moderadores comuns, já que dono e Administrador veem todos os canais).
  - Fila da Salinha (`destination = 'salinha'`): membros listados em `TECH_TEAM_USER_IDS`, seguindo o mesmo padrão de avisos, propostas e sugestões de jogos.
- **Exibição segura das evidências:** categorias sensíveis (`explicit_avatar`, `explicit_content`) iniciam com mídia oculta/borrada atrás de um botão explícito (`Mostrar imagem`); links capturados no snapshot são exibidos apenas como texto plano copiável (nunca como links clicáveis).

## Consequências

- Evidências permanecem íntegras para análise mesmo que a mensagem seja editada/apagada ou que o usuário altere ou remova avatar, bio e links após a denúncia.
- Canais privados não vazam para quem não tem acesso, e nenhuma dependência ou serviço externo precisa ser adicionado ao stack.
- A denúncia continua acessível na fila mesmo se o canal, mensagem ou servidor forem removidos depois (`ON DELETE SET NULL`).
- Limitação aceita (YAGNI): os arquivos binários originais (anexos/avatares) não são duplicados em disco nesta etapa; se o arquivo for fisicamente removido por exclusão de conta ou limpeza, os metadados (nome, tipo, URL original, texto e links) permanecem preservados no `evidence_snapshot`.

## Fontes

- Padrão *Evidence Snapshot* em sistemas de Trust & Safety (captura pontual imutável contra mutação e exclusão)
- [docs/CARGOS.md](../CARGOS.md) (modelo de permissões e visibilidade de canais por dono/Administrador)
- [ADR 0036. Registro de auditoria do servidor](0036-registro-de-auditoria.md)
- [ADR 0051. Perfil por servidor](0051-perfil-por-servidor.md)
- [ADR 0093. Avisos enviados pelo time a qualquer momento](0093-avisos-enviados-a-qualquer-momento.md)
