# 0142. Permissões acima de 32 bits (inteiro seguro de 53 bits) e permissão de trancar sala de voz

- Status: aceito
- Data: 2026-12-27
- Relacionado: [0054](0054-emojis-de-outros-servidores.md), [0017](0017-visitante-na-call.md)

## Contexto

Com a revisão das permissões de cargos, surgiu a necessidade de criar a permissão **Trancar sala de voz** (`LOCK_VOICE_CHANNEL`), controlando quem pode trancar/destrancar uma chamada de voz e aceitar/recusar pedidos para entrar ("bater na porta").

O [ADR 0054](0054-emojis-de-outros-servidores.md) ocupou o bit 31 (`USE_EXTERNAL_EMOJIS`), esgotando os 32 bits usados pelo bitwise do JavaScript (`|`, `&`, `~`, `>>> 0`) nos clientes desktop e mobile. O Postgres (`BIGINT`) e o Go (`int64`) já suportam 63 bits positivos (`0..62`).

## Opções consideradas

1. **Manter `number` no JSON usando inteiros seguros de 53 bits (`0..52`) + `BigInt` internamente no TypeScript (escolhida).**
   - Mantém o contrato JSON atual (`permissions`, `allow`, `deny` como números inteiros), dando 100% de retrocompatibilidade com apps desktop/mobile instalados e bots existentes.
   - Libera 21 novos bits (`32..52`) sem migration de schema.
   - No TypeScript, toda operação de bit passa por helpers (`has`, `hasAny`, `combine`, `add`, `remove`, `diff`, `normalize`) que convertem para `BigInt` internamente e devolvem `number`.
   - `toBits(n)` continua aceitando números negativos legados de 32 bits (`1<<31` com sinal) enviados por apps antigos.

2. **`BigInt` serializado como string na API (modelo do Discord).**
   - Solução definitiva para mais de 53 bits, mas quebra o contrato JSON de todos os apps instalados, bots e integrações MCP por causa de uma única permissão.

3. **Coluna separada `permissions_extra` no Postgres.**
   - Duplica toda a lógica de cálculo, sobrescritas por canal, snapshot, auditoria e `CanGrant` sem necessidade, já que `BIGINT` e `int64` já acomodam bits acima de 31.

## Decisão

- Adotamos a **opção 1**: os bits de permissão passam a poder ocupar os **53 bits seguros** do `number` IEEE 754 (`0..52`, `Number.MAX_SAFE_INTEGER = 2**53 - 1`).
- No backend, `TestAllBitsFit32Bits` é substituído por `TestAllBitsFitSafeInt53`.
- No desktop e no mobile, `lib/permissions.ts` exporta helpers puros baseados em `BigInt` para toda operação de bit; os consumidores (`PermissionSwitches`, `channelPermissions`, `auditDetails`, etc.) não fazem mais bitwise 32-bit direto sobre permissões.
- Criamos `LOCK_VOICE_CHANNEL` (`1 << 32`, `4294967296`), **desligada no `@everyone` por padrão**, válida por canal de voz (e categorias) e dependente de `CONNECT` em canais de voz:
  - Controla trancar/destrancar sala de voz e aceitar/recusar pedidos para entrar (`call:lock`, `call:knock_respond`).
  - Visitante na call segue o `@everyone` do canal (igual à mesa de áudio no ADR 0017), ficando sem trancar por padrão.
  - Pedidos para entrar (`call:knock`) só são enviados a quem possui `LOCK_VOICE_CHANNEL` no canal.
  - Dono e `ADMINISTRATOR` herdam automaticamente via `All`.

## Consequências

- **Boas:** zero quebra de contrato com clientes/bots existentes; sem migration de banco; espaço para mais 20 permissões futuras (`33..52`).
- **Ruins:** se o projeto passar de 53 permissões no futuro, precisará migrar para string na API (opção 2). Apps antigos que ainda fazem bitwise 32-bit direto ao salvar um cargo podem limpar o bit 32+ ao regravar uma permissão (o servidor continua autorizando com o valor salvo até o app atualizar).
