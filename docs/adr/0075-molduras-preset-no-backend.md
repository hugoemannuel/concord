# 0075. Molduras de avatar como catálogo de presets servidos pelo backend em WebP

- Status: aceito
- Data: 2026-11-29

## Contexto

A versão inicial de molduras de avatar (#482) permitia que cada pessoa enviasse uma foto ou GIF próprio. Na prática, fotos comuns não ornam ao redor de um avatar circular: exigiram `border-radius` e um recorte `mask-image: radial-gradient(...)` no CSS para abrir um buraco no centro e evitar cobrir o rosto. O resultado visual ficava artificial e desalinhado em comparação às decorações de avatar do Discord.

O objetivo agora é substituir o upload por um catálogo fechado e curado de ~132 presets originais (inspirados nos temas do Discord, livres de copyright), todos liberados automaticamente. As forças em jogo são:

- **Encaixe visual e transparência**: bordas orgânicas, partículas e adornos precisam de canal alfa de 8 bits suave e de `object-fit: contain` (sem máscara circular rígida), escalados em `1,2×` o tamanho do avatar.
- **Tamanho do instalador e auto-update**: o app desktop (Electron) distribui atualizações via GitHub Releases; embutir ~132 animações no bundle acrescentaria ~15–25 MB a cada release.
- **Multiplataforma futura**: o app Android (`mobile/`) consumirá o mesmo catálogo em uma entrega futura sem duplicar dezenas de megabytes de mídia no APK.
- **Performance em listas cheias**: servidores e conversas precisam continuar carregando apenas um quadro estático leve (4–8 KB), montando a versão animada apenas no hover/foco, no cartão de perfil ou na prévia.
- **Compatibilidade com o código existente**: ~25 componentes no frontend já consomem `avatar_decoration_url` e o padrão `a_<nome>` + `/static` via `profileMedia.ts`, `mediaLayers` e `Avatar.tsx`, além do suporte ao perfil por servidor (`memberprofile`, ADR 0051).

## Opções consideradas

1. **Embutir os WebPs no bundle do frontend (`assets/decorations/*.webp` com `?no-inline`, como `badges`)**: elimina requisições de rede no Electron e dispensa mudanças no script de deploy da VPS. Em contrapartida, aumenta o instalador e cada auto-update em ~15–25 MB e obriga o app mobile a baixar ou duplicar os arquivos depois.
2. **Manter o upload de molduras junto com o catálogo de presets**: preserva compatibilidade com uploads antigos, mas mantém rotas, código de recorte/upload, limpeza de mídia órfã e máscara CSS para um fluxo que produz resultado visual ruim e foi descartado no produto.
3. **Servir os presets pelo backend (`/api/decorations/...`) em Animated WebP + WebP estático, guardando apenas o ID do preset no banco (`avatar_decoration_id`) e derivando `avatar_decoration_url` na resposta**: mantém o instalador Electron enxuto, entrega o mesmo catálogo para Desktop, Web e futuro Mobile com cache HTTP imutável de 1 ano, evita inflar o binário Go (assets sincronizados via `rsync` no `deploy-vps.sh`) e preserva o contrato `avatar_decoration_url` + `/static` já usado pelo frontend.

## Decisão

Adotar a **Opção 3**: catálogo fechado de presets no backend servidos em Animated WebP e WebP estático.

- **Banco e domínio (`internal/cosmetics`, `internal/user`, `internal/memberprofile`)**: `users` e `server_member_profiles` passam a guardar `avatar_decoration_id TEXT` validado contra o catálogo fechado em `internal/cosmetics/decorations.go` (sincronizado com o frontend por teste unitário, no mesmo molde de `namestyle`). No perfil por servidor, `NULL` herda o global, `'none'` desliga a moldura naquele servidor e `'<preset-id>'` sobrescreve.
- **Compatibilidade de URL**: o backend deriva `avatar_decoration_url` no formato `/api/decorations/a_<id>?v=1` (presets animados, onde `/static` entrega `<id>-still.webp`) e `/api/decorations/<id>?v=1` (estáticos, entregando `<id>.webp`). Assim, `profileMedia.ts`, `mediaLayers`, `Avatar.tsx` e consumidores de `user:update` continuam operando sem retrabalho em ~25 telas.
- **Entrega estática e cache**: `GET /api/decorations/:asset` e `GET /api/decorations/:asset/static` validam o identificador contra o catálogo (bloqueando *path traversal*) e servem os arquivos de `DECORATIONS_DIR` (padrão `./assets/decorations`) com `Content-Type: image/webp`, `Cache-Control: public, max-age=31536000, immutable` e `ETag`.
- **Remoção de upload e máscara**: as rotas e UI de upload/crop de moldura são removidas; a migration adiciona `avatar_decoration_id` e zera os valores legados de `avatar_decoration_url` (mantendo a coluna antiga para compatibilidade *zero-downtime* durante o deploy/rollback na VPS); e `[data-decoration]` em `main.css` perde o `border-radius` e o `mask-image` circular, passando a `object-fit: contain`.
- **Assets originais**: os 132 presets são gerados originalmente (pipeline reprodutível + artes próprias) em canvas `240×240` com alfa de 8 bits, Animated WebP em 12–16 fps (loop perfeito, meta ≤ 100 KB) e quadro estático ≤ 8 KB, livres de copyright.

## Consequências

- O instalador do Electron, o bundle web e o binário Go não crescem com os assets das molduras, e o futuro suporte no app Android poderá consumir `/api/decorations/...` diretamente.
- Adicionar ou ajustar molduras futuras exige apenas atualizar os WebPs e incrementar a versão `?v=` no catálogo, sem rebuild do cliente para correções visuais de um preset já existente.
- O `scripts/deploy-vps.sh` precisa sincronizar `backend/assets/decorations/` para `$DIR/decorations/` na VPS e configurar `DECORATIONS_DIR`.
- A primeira visualização de cada moldura faz um `GET` leve antes de ficar armazenada no cache imutável de 1 ano do cliente.
- Molduras antigas enviadas por upload antes desta mudança deixam de existir após a migration.

## Fontes

- MDN Web Docs — Image file type and format guide (Animated WebP e canal alfa): https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Image_types#webp_image
- Can I Use — WebP image format (suporte Chromium/Electron e navegadores modernos): https://caniuse.com/webp
- MDN Web Docs — `Cache-Control: immutable` (RFC 9111 / RFC 8246): https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control#immutable
- ADRs internos relacionados: [0008. Salvar o perfil no "Aplicar"](0008-perfil-salva-no-aplicar.md), [0051. Perfil por servidor](0051-perfil-por-servidor.md) e spec anterior [Faixa e moldura no perfil](../superpowers/specs/2026-10-31-faixa-e-moldura-design.md).
