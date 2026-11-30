# Molduras de avatar por presets — design

Data: 2026-11-29
Substitui a parte de molduras da spec [Faixa e moldura no perfil](2026-10-31-faixa-e-moldura-design.md).
ADR relacionado: [0075. Molduras de avatar como catálogo de presets servidos pelo backend em WebP](../../adr/0075-molduras-preset-no-backend.md).

## Objetivo

Repaginar do zero a funcionalidade de moldura no perfil: remover o envio de fotos/GIFs próprios (que não ornavam ao redor do avatar circular) e substituí-lo por um catálogo rico de **206 molduras pré-definidas originais** em **13 categorias** (incluindo *Fofo & Bichinhos*, *Energia & Aura*, *Cultura Japonesa*, *Brasões & Elos* e homenagens diretas em *Lendas dos Animes*), **todas liberadas automaticamente** para qualquer usuário, com um editor dedicado estilo Discord (busca, categorias, prévia em múltiplos tamanhos e botão **Aplicar**) funcionando tanto no perfil global quanto no perfil por servidor.

## Decisões (com o porquê)

1. **Catálogo fechado de 206 presets originais em WebP (sem upload e sem loja):**
   - Copiar os arquivos proprietários do Discord violaria direitos autorais; por isso, todo o catálogo será produzido originalmente via pipeline reprodutível + artes próprias em canvas transparente `240×240`.
   - O formato é **Animated WebP** (166 molduras animadas) + **WebP estático** (40 molduras estáticas). Diferente do GIF (limitado a 256 cores e transparência binária de 1 bit que serrilha bordas sobre o avatar), o Animated WebP suporta canal alfa de 8 bits suave e é 60–80% menor.
   - Todas as 206 opções ficam liberadas para todos os usuários desde o primeiro momento (sem moedas, loja, bloqueio ou nível mínimo).
2. **Servir os WebPs pelo backend (`/api/decorations/...`) em vez de embutir no frontend ([ADR 0075](../../adr/0075-molduras-preset-no-backend.md)):**
   - Evita inflar o instalador e os auto-updates do Electron via GitHub Releases em ~10–15 MB.
   - Permite que o app desktop, o app web e a futura fatia do app Android consumam exatamente a mesma origem com `Cache-Control: public, max-age=31536000, immutable`.
   - O backend continua resolvendo `avatar_decoration_url` (`/api/decorations/a_<id>?v=1` para animadas e `/api/decorations/<id>?v=1` para estáticas) e a rota `/static` entrega `<id>-still.webp`, mantendo compatibilidade com `profileMedia.ts`, `mediaLayers` e todos os `Avatar` do app.
3. **Separar "Faixa" e "Moldura de avatar" em Configurações → Perfis:**
   - A **Faixa** (`nameplate`) mantém seu funcionamento atual no próprio bloco/modal.
   - A **Moldura de avatar** ganha bloco próprio (`DecorationTile`) e modal dedicado (`DecorationModal`) com prévia grande (`128 px`) e 4 miniaturas com status, seguindo o padrão do repo de salvar apenas ao clicar em **"Aplicar"** ([ADR 0008](../../adr/0008-perfil-salva-no-aplicar.md)).
4. **Remoção da máscara circular rígida em `[data-decoration]` (`main.css`):**
   - A máscara `radial-gradient` e o `border-radius` em `[data-decoration]` existiam apenas para abrir um buraco em fotos opacas enviadas por upload. Com WebPs desenhados em torno do círculo interno de `83.33%` (`200×200` dentro de `240×240`), removemos `mask-image` e `border-radius` e passamos a usar `object-fit: contain`, permitindo que orelhas, chifres, pétalas, chamas e brilhos sobreponham suavemente a borda do avatar.
5. **Limpeza de molduras antigas de upload e suporte completo ao perfil por servidor:**
   - A migration `000222` remove as referências antigas de moldura por upload e adiciona `avatar_decoration_id`.
   - Em `server_member_profiles`, `avatar_decoration_id` aceita três estados: `NULL` (herda do perfil global), `'none'` (desliga a moldura neste servidor) ou um `<preset-id>` válido (sobrescreve só neste servidor).

## Arquitetura (arquivos, pastas, rotas e fluxo de dados)

### 1. Banco de dados (`backend/migrations/000222_avatar_decoration_presets`)

- Adicionar `avatar_decoration_id TEXT` em `users` (default `NULL`) e `avatar_decoration_id TEXT` em `server_member_profiles` (default `NULL`, onde `NULL` = herda, `'none'` = desligada no servidor, `<id>` = preset).
- Zerar os valores legados de `avatar_decoration_url` em `users` e `server_member_profiles` (`UPDATE ... SET avatar_decoration_url = NULL WHERE avatar_decoration_url IS NOT NULL`), mantendo a coluna antiga no esquema nesta entrega para garantir compatibilidade *zero-downtime* com o binário anterior durante o restart/rollback na VPS (`deploy-vps.sh`).
- `.down.sql` remove `avatar_decoration_id` de `users` e `server_member_profiles`.

### 2. Backend (`backend/`)

- **`internal/cosmetics/decorations.go`** (novo) e **`decorations_test.go`**:
  - Catálogo fechado com os 206 presets (`Preset{ID string, Animated bool}`), mapa O(1) de lookup e `ValidDecoration(id string) bool`.
  - `ValidMemberDecoration(id string) bool`: aceita `"none"` ou `ValidDecoration(id)`.
  - `DecorationURL(id *string) *string`: retorna `nil` se `id == nil` ou `""` ou `"none"` ou desconhecido; se animado, `/api/decorations/a_<id>?v=1`; se estático, `/api/decorations/<id>?v=1`.
  - `DecorationExpr(alias string)` e `Look`: consultas SQL leem `avatar_decoration_id` e constroem a resposta mantendo `avatar_decoration_url` (derivado via `CASE` no SQL ou `DecorationURL` em Go) e expondo também `avatar_decoration_id` quando necessário para o editor (`SelfUser` / `SelfOverrides` / `PublicProfile`).
- **`internal/cosmetics/handler.go`** e **`cmd/wire_cosmetics.go`**:
  - Rotas públicas (cacheáveis, sem auth obrigatória igual `/api/profile-media/`):
    - `GET /api/decorations/:asset` → extrai `id` (removendo prefixo `a_`), valida no catálogo, entrega `<id>.webp`.
    - `GET /api/decorations/:asset/static` → extrai `id`, valida no catálogo, se animado entrega `<id>-still.webp`, se estático entrega `<id>.webp`.
  - Proteção contra *path traversal*: qualquer `:asset` fora do mapa fechado do catálogo retorna `404`.
  - Cabeçalhos de resposta: `Content-Type: image/webp`, `Cache-Control: public, max-age=31536000, immutable`, `ETag`.
  - Diretório configurável via `DECORATIONS_DIR` com fallback `./assets/decorations`.
- **`internal/user/`**:
  - `routes.go`: substituir `POST /users/me/decoration` por `PUT /users/me/decoration` (`{"preset_id": "<id>" | null}`), mantendo `DELETE /users/me/decoration` (grava `NULL`).
  - `cosmetics_handler.go`, `cosmetics_service.go`, `cosmetics_repository.go`: validar `preset_id` via `cosmetics.ValidDecoration`, atualizar `avatar_decoration_id` em `users` (sem apagar arquivo do disco, pois não é upload) e publicar `user:update`.
  - `model.go`, `repository.go`, `profile_columns.go`: trocar leitura/gravação de `avatar_decoration_url` por `avatar_decoration_id`, derivando `avatar_decoration_url` e `avatar_decoration_id` no JSON retornado.
- **`internal/memberprofile/`**:
  - `routes.go`: remover `MediaDecoration` das rotas de upload/delete de mídia (`/servers/:id/my-profile/decoration`).
  - `model.go`: adicionar `AvatarDecorationID Field[string]` ao `Patch` de `PATCH /servers/:id/my-profile`, além de `AvatarDecorationID *string` em `Overrides`/`SelfOverrides` e incluir na verificação `Empty()`.
  - `columns.go`, `repository.go`, `service.go`: validar `AvatarDecorationID` (`null` → herda global; `"none"` → desliga no servidor e devolve `avatar_decoration_url: null` efetivo; `"<id>"` → sobrescreve). `DecorationExpr(smp, u)` resolve o ID efetivo (`CASE WHEN smp.avatar_decoration_id = 'none' THEN NULL ELSE COALESCE(smp.avatar_decoration_id, u.avatar_decoration_id) END`) e deriva a URL correspondente.
- **Demais pacotes que listam usuários/membros**:
  - `internal/conversation/`, `internal/message/`, `internal/server/`, `internal/friendship/`, `internal/level/`: atualizar queries SQL e scans para usar `avatar_decoration_id` / `cosmetics.Expr` / `cosmetics.DecorationURL`.
- **Deploy (`scripts/deploy-vps.sh` + `scripts/deploy-vps.test.mjs`)**:
  - Sincronizar `backend/assets/decorations/` para `$DIR/decorations/` via `rsync -az --delete --chmod=D755,F644`.
  - Definir `DECORATIONS_DIR=$DIR/decorations` no ambiente do serviço na VPS.

### 3. Pipeline de geração dos assets (`scripts/generate-decorations/` → `backend/assets/decorations/`)

- **Especificação visual de cada arquivo:**
  - Dimensões: `240×240` px (proporção `1:1`).
  - Geometria alinhada a `DECORATION_SCALE = 1.25`: o avatar interno ocupa os `192×192` centrais (`80%` de largura/altura, raio `96 px` no centro `(120, 120)`), deixando `24 px` de margem externa e `22 px` de abraço na borda para chamas, nuvens, orelhas, chifres, asas, coroas e partículas; o núcleo (`r <= 74`) fica limpo.
  - **Animadas (166 presets):** `<id>.webp` (Animated WebP em loop perfeito sem salto no reinício, canal alfa 8-bit suave) + `<id>-still.webp` (quadro representativo estático com elementos bem visíveis).
  - **Estáticas (40 presets):** `<id>.webp` (WebP com alfa 8-bit, meta ≤ 35 KB).
  - Orçamento total estimado no disco: ~20–24 MB.
- **Gerador reprodutível (`scripts/generate-decorations/`):**
  - Scripts dedicados fora do bundle de produção (sem adicionar dependências em `frontend/package.json` ou `backend/go.mod`) que geram todas as 206 molduras com alta variação estética (chamas volumosas reais, arcos energéticos, turbilhões cósmicos, bichinhos com capuz/guizo/sushi, HUDs sci-fi, elementos góticos, pixel art 8-bit, **Cultura Japonesa**, **Brasões & Elos** e artes diretas em **Lendas dos Animes**) e validam dimensões, transparência central e tamanho máximo em KB.

### 4. Frontend (`frontend/src/renderer/src/`)

- **`features/profile/lib/decorationCatalog.ts`** + **`decorationCatalog.test.ts`**:
  - Metadados completos das 13 categorias e dos 206 presets: `id`, `name`, `category`, `animated`, `description`, `tags`.
  - Helper `decorationUrl(id)` (mesma regra `/api/decorations/a_<id>?v=1` e `/api/decorations/<id>?v=1`) e `decorationStillUrl(id)`.
  - Helper `filterDecorations(query, category)` (busca por nome/tags/categoria + filtro `all` | `animated` | categoria específica).
  - Helper `surpriseDecoration(currentId)`: sorteia um preset diferente do atual.
  - Teste unitário conferindo que a lista e o flag `animated` de todos os 206 IDs batem 1:1 com `backend/internal/cosmetics/decorations.go`, e que todos os arquivos `.webp` (e `-still.webp` para os animados) existem em `backend/assets/decorations/`.
- **`features/profile/lib/cosmetics.ts`** + **`assets/main.css`**:
  - Ajustar `DECORATION_SCALE = 1.25` e `decorationBox(size)` (removendo `borderRadius` e `holeRadius` não mais usados pela máscara).
  - Em `assets/main.css`: remover `border-radius`, `mask-image` e `-webkit-mask-image` da regra `[data-decoration]`, usando `object-fit: contain`.
- **`features/profile/lib/profileMedia.ts`**:
  - Ajustar `profileMediaSrc` para inserir `/static` antes da query string (`?v=1`) quando `animate: false` em URLs animadas: `/api/decorations/a_fogo_vivo?v=1` → `/api/decorations/a_fogo_vivo/static?v=1`.
- **`shared/ui/Avatar.tsx`** + **`Avatar.test.tsx`**:
  - Atualiza automaticamente com `profileMediaSrc` + `object-fit: contain` (sem máscara). Respeita `prefers-reduced-motion: reduce` para não montar animação desnecessária.
- **API e Tipos (`features/auth/store/authStore.ts`, `features/profile/api/users.ts`, `features/memberProfiles/`)**:
  - Adicionar `avatar_decoration_id?: string | null` em `User`, `PublicProfile` e `MemberProfileOverrides`.
  - Trocar `uploadCosmetic`/`deleteCosmetic` de moldura por `setDecoration(presetId: string | null)` (`PUT /users/me/decoration` ou `DELETE /users/me/decoration`).
  - No perfil por servidor, enviar `avatar_decoration_id` via `PATCH /servers/:id/my-profile` (`null` = herdar padrão do perfil, `'none'` = sem moldura no servidor, `'<id>'` = preset).
  - Remover `decoration` de `CosmeticImageKind`, de `ImageCropModal.tsx` e do recorte de GIF com transparência no `cropImage` caso não seja mais usado para moldura (mantendo apenas para `avatar`/`banner`/`nameplate`).
- **Configurações → Perfis (`features/settings/components/profile/`)**:
  - `tiles/ProfileTiles.tsx`: exibir dois blocos separados: `NameplateTile` (**"Faixa"**) e `DecorationTile` (**"Moldura de avatar"**).
  - `tiles/NameplateTile.tsx` (renomeado/refatorado de `CosmeticsTile.tsx`): mostra a linha de faixa atual e abre o modal de **Faixa**.
  - `tiles/DecorationTile.tsx` (novo): mostra miniatura do avatar do usuário com a moldura atual (parada) e o resumo do nome da moldura (`"Nenhum"`, `"Padrão do perfil"` ou nome do preset via `profileTiles.ts`).
  - `cosmetics/CosmeticsModal.tsx` e `cosmetics/CosmeticsEditor.tsx` / `hooks/useCosmeticsEditor.ts`: simplificados para cuidar exclusivamente da **Faixa**.
  - **`decorations/`** (pasta nova na feature `settings/components/profile/decorations/`):
    - `DecorationModal.tsx`: modal `"Mudar moldura de avatar"`, mantém estado local `selectedId` (rascunho), aplica via callback ao clicar em **"Aplicar"** (mostrando estado `busy`), fecha no **"Cancelar"** / `Esc`, e oferece **"Surpreenda-me"** no rodapé.
    - `DecorationGrid.tsx`: barra de busca (`"Buscar moldura..."`), chips de filtro (`"Todas"`, `"Animadas"`, e as 11 categorias), cards especiais no topo (`"Usar padrão do perfil"` no modo servidor e `"Nenhum"` sempre) seguidos dos presets agrupados por categoria em grid de 3 colunas. Cada card usa `useHoverActive` para exibir `<id>-still.webp` em repouso e montar a animação apenas quando em hover/foco (mantendo o modal fluido com 132 itens).
    - `DecorationPreview.tsx`: painel de prévia estilo Discord com avatar grande (`128 px`) animando ao vivo, coluna lateral com 4 avatares em tamanhos reais (`44 px`, `32 px`, `44 px` com bolinha online, `32 px` com bolinha online), e cartão de informações abaixo com nome da moldura, categoria, selo `"Animada"` ou `"Estática"` e descrição curta.
  - `modals/ProfileEditModal.tsx`: adiciona `'decoration'` ao `ProfileModalId`, passando a prévia base (`user`, `avatarUrl`, `name`) e o alvo (global ou servidor).

## Catálogo completo dos 132 presets (11 categorias)

Contagem total: **132 presets** (**99 animados** + **33 estáticos**). Todos liberados automaticamente.

### 1. Energia & Aura (14 presets: 12 animadas, 2 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `fumaca_neon` | Fumaça Neon | Animada |
| `portal_galactico` | Portal Galáctico | Animada |
| `chamas_violeta` | Chamas Violeta | Animada |
| `anel_eletrico` | Anel Elétrico | Animada |
| `aura_esmeralda` | Aura Esmeralda | Animada |
| `vortice_cosmico` | Vórtice Cósmico | Animada |
| `onda_plasma` | Onda Plasma | Animada |
| `prisma_arco_iris` | Prisma | Animada |
| `pulso_rubi` | Pulso Rubi | Animada |
| `nevoa_artica` | Névoa Ártica | Animada |
| `raio_dourado` | Raio Dourado | Animada |
| `eclipse_solar` | Eclipse Solar | Animada |
| `halo_neon_azul` | Halo Neon Azul | Estática |
| `holograma_ciano` | Holograma | Estática |

### 2. Elementos (12 presets: 10 animadas, 2 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `fogo_vivo` | Fogo Vivo | Animada |
| `chamas_azuis` | Chamas Azuis | Animada |
| `gelo_cristalino` | Gelo Cristalino | Animada |
| `neve_caindo` | Neve Caindo | Animada |
| `tempestade_eletrica` | Tempestade Elétrica | Animada |
| `ondas_do_mar` | Ondas do Mar | Animada |
| `magma_vulcanico` | Magma | Animada |
| `folhas_outono` | Folhas de Outono | Animada |
| `vento_espiral` | Vento Espiral | Animada |
| `nuvem_chuvosa` | Nuvem Chuvosa | Animada |
| `areia_dourada` | Areia Dourada | Estática |
| `aurora_boreal` | Aurora Boreal | Estática |

### 3. Natureza & Flores (12 presets: 9 animadas, 3 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `valsa_borboletas` | Valsa das Borboletas | Animada |
| `rosas_brancas` | Rosas Brancas | Animada |
| `sakura_caindo` | Sakura Caindo | Animada |
| `lotus_brilhante` | Lótus Brilhante | Animada |
| `vinhas_misticas` | Vinhas Místicas | Animada |
| `vagalumes` | Vagalumes | Animada |
| `flores_noturnas` | Flores Noturnas | Animada |
| `cogumelos_magicos` | Cogumelos Mágicos | Animada |
| `chuva_petalas` | Chuva de Pétalas | Animada |
| `jardim_dourado` | Jardim Dourado | Estática |
| `girassois` | Girassóis | Estática |
| `folhagem_tropical` | Folhagem Tropical | Estática |

### 4. Fofo & Bichinhos (14 presets: 10 animadas, 4 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `macacao_panda` | Macacão de Panda | Animada |
| `gato_preto` | Gato Preto | Animada |
| `gato_branco` | Gato Branco | Animada |
| `gato_rosa` | Gato Rosa | Animada |
| `orelhas_coelho` | Orelhas de Coelho | Animada |
| `gatinho_lua` | Gatinho na Lua | Animada |
| `capivara_zen` | Capivara Zen | Animada |
| `raposa_laranja` | Raposa | Animada |
| `axolote_rosa` | Axolote | Animada |
| `nuvem_arco_iris` | Nuvem Arco-Íris | Animada |
| `sapo_fofo` | Sapo Fofo | Estática |
| `urso_polar` | Urso Polar | Estática |
| `cachorrinho` | Cachorrinho | Estática |
| `pato_nuvem` | Pato na Nuvem | Estática |

### 5. Signos (12 presets: 12 animadas, 0 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `signo_aries` | Áries | Animada |
| `signo_touro` | Touro | Animada |
| `signo_gemeos` | Gêmeos | Animada |
| `signo_cancer` | Câncer | Animada |
| `signo_leao` | Leão | Animada |
| `signo_virgem` | Virgem | Animada |
| `signo_libra` | Libra | Animada |
| `signo_escorpiao` | Escorpião | Animada |
| `signo_sagitario` | Sagitário | Animada |
| `signo_capricornio` | Capricórnio | Animada |
| `signo_aquario` | Aquário | Animada |
| `signo_peixes` | Peixes | Animada |

### 6. Cyberpunk & Tech (12 presets: 9 animadas, 3 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `hud_neon_rosa` | HUD Neon Rosa | Animada |
| `circuito_ciano` | Circuito Ciano | Animada |
| `glitch_rgb` | Glitch RGB | Animada |
| `visor_scifi` | Visor Sci-Fi | Animada |
| `matrix_digital` | Matrix Digital | Animada |
| `radar_holografico` | Radar Holográfico | Animada |
| `synthwave_sol` | Synthwave | Animada |
| `scanner_laser` | Scanner Laser | Animada |
| `overclock_vermelho` | Overclock | Animada |
| `headset_gamer` | Headset Gamer | Estática |
| `pixel_cyber` | Pixel Cyber | Estática |
| `terminal_verde` | Terminal Verde | Estática |

### 7. Fantasia & Místico (12 presets: 9 animadas, 3 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `asas_anjo` | Asas de Anjo | Animada |
| `asas_sombrias` | Asas Sombrias | Animada |
| `coroa_real` | Coroa Real | Animada |
| `halo_dourado` | Halo Dourado | Animada |
| `runas_arcanas` | Runas Arcanas | Animada |
| `lua_estrelas` | Lua e Estrelas | Animada |
| `dragao_oriental` | Dragão Oriental | Animada |
| `fenix_flamejante` | Fênix | Animada |
| `portao_celestial` | Portão Celestial | Animada |
| `espadas_cruzadas` | Espadas Cruzadas | Estática |
| `cajado_cristal` | Cajado de Cristal | Estática |
| `constelacao_azul` | Constelação | Estática |

### 8. Sombrio & Gótico (12 presets: 9 animadas, 3 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `caveiras_fumaca` | Caveiras de Fumaça | Animada |
| `teia_aranha` | Teia e Aranha | Animada |
| `morcegos_noturnos` | Morcegos Noturnos | Animada |
| `olhos_escuridao` | Olhos na Escuridão | Animada |
| `nevoa_fantasma` | Névoa Fantasma | Animada |
| `lua_de_sangue` | Lua de Sangue | Animada |
| `centopeia_neon` | Centopeia Neon | Animada |
| `espinhos_escarlate` | Espinhos Escarlate | Animada |
| `laminas_goticas` | Lâminas Góticas | Animada |
| `correntes_prata` | Correntes Prateadas | Estática |
| `chifres_sombrios` | Chifres Sombrios | Estática |
| `rosas_negras` | Rosas Negras | Estática |

### 9. Anime & Pop (12 presets: 9 animadas, 3 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `espirito_azul` | Espírito Azul | Animada |
| `aura_dourada_batalha` | Aura Dourada | Animada |
| `petalas_batalha` | Pétalas de Batalha | Animada |
| `linhas_velocidade` | Linhas de Velocidade | Animada |
| `estrelas_kawaii` | Estrelas Kawaii | Animada |
| `coracoes_flutuantes` | Corações Flutuantes | Animada |
| `brilho_idol` | Brilho Idol | Animada |
| `selo_magico` | Selo Mágico | Animada |
| `corte_katana` | Corte de Katana | Animada |
| `mascara_kitsune` | Máscara Kitsune | Estática |
| `shuriken_kunai` | Shuriken e Kunai | Estática |
| `bandana_ninja` | Bandana Ninja | Estática |

### 10. Retrô & Pixel Art (10 presets: 6 animadas, 4 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `moldura_8bit_dourada` | Moldura 8-Bit Dourada | Animada |
| `coracoes_pixel` | Corações Pixel | Animada |
| `moedas_arcade` | Moedas Arcade | Animada |
| `fogo_pixel` | Fogo Pixel | Animada |
| `tv_glitch` | TV Glitch | Animada |
| `estrelas_16bit` | Estrelas 16-Bit | Animada |
| `nuvem_pixel` | Nuvem Pixel | Estática |
| `espada_rpg` | Espada RPG | Estática |
| `fita_vhs` | Fita VHS | Estática |
| `controle_retro` | Controle Retrô | Estática |

### 11. Minimalista & Elegante (10 presets: 4 animadas, 6 estáticas)
| ID | Nome | Tipo |
|---|---|---|
| `gradiente_aurora` | Gradiente Aurora | Animada |
| `brilho_sutil` | Brilho Sutil | Animada |
| `confete_festivo` | Confete Festivo | Animada |
| `estrelinhas_delicadas` | Estrelinhas Delicadas | Animada |
| `anel_dourado` | Anel Dourado | Estática |
| `anel_prata` | Anel Prata | Estática |
| `perolas` | Pérolas | Estática |
| `diamantes` | Diamantes | Estática |
| `borda_cristal` | Borda Cristal | Estática |
| `gradiente_por_do_sol` | Gradiente Pôr do Sol | Estática |

## Comportamento responsivo e acessibilidade

- **Desktop largo (`1280 px`):** Modal em 2 colunas:
  - Coluna esquerda (~56%): campo de busca, barra de chips de categorias com rolagem horizontal se necessário e grid de 3 colunas agrupado por categoria, com altura rolável.
  - Coluna direita (~44%): prévia principal grande (`128 px`) animando ao vivo + coluna lateral com 4 miniaturas em tamanhos reais (`44 px`, `32 px`, `44 px` com status online, `32 px` com status online) + card informativo com nome, categoria e selo `Animada`/`Estática`.
  - Rodapé: **"Surpreenda-me"** à esquerda; **"Cancelar"** e **"Aplicar"** à direita.
- **Tablet (`768 px`):** Mantém as 2 colunas mais compactas; se a largura da coluna direita apertar, as 4 miniaturas ficam em fileira horizontal logo abaixo da prévia grande (`112 px`).
- **Celular / janela estreita (`360 px`):** Layout vertical em 1 coluna:
  - Prévia compacta no topo (avatar `80 px` + 2 miniaturas `32 px` com e sem status + nome da moldura selecionada).
  - Busca e chips com rolagem horizontal (`touch-action: pan-x`, alvos `min-h-10`).
  - Grid de 3 colunas com espaçamento confortável para toque.
  - Rodapé fixo na base com **"Surpreenda-me"**, **"Cancelar"** e **"Aplicar"**.
- **Acessibilidade e design system:**
  - Navegação completa por teclado no grid (`aria-pressed` no card selecionado, `focus-ring` visível).
  - Respeito a `prefers-reduced-motion: reduce`: exibe o quadro estático mesmo no hover e na prévia.
  - Ícones exclusivos de `shared/ui/icons` e botões exclusivamente via `Button`, `IconButton` ou `CloseButton` (validado por `node scripts/check-design.mjs`).

## Textos aprovados

- Blocos em Configurações → Perfis: `"Faixa"`, `"Moldura de avatar"`
- Título do modal: `"Mudar moldura de avatar"`
- Opções especiais: `"Nenhum"`, `"Usar padrão do perfil"` (no modo perfil de servidor)
- Controles, filtros e selos: `"Buscar moldura..."`, `"Todas"`, `"Animadas"`, `"Animada"`, `"Estática"`, `"Surpreenda-me"`, `"Cancelar"`, `"Aplicar"`
- Nomes das 11 categorias e dos 132 presets listados na seção **Catálogo completo dos 132 presets** acima.

## Fora de escopo

- App Android (`mobile/`): continua ignorando mudanças nesta entrega; será tratado em uma fatia futura consumindo diretamente `/api/decorations/`.
- Upload de moldura personalizada (removido por decisão de produto).
- Perfis salvos (`savedprofile` / `ProfileSnapshot`): também guarda, compara no estado *"Em uso"*, exibe no card e reaplica `avatar_decoration_id`.
- Loja, moeda virtual, desbloqueio progressivo ou restrição por cargo/nível.
- Mudanças visuais ou de catálogo na **Faixa** (`nameplate`), exceto a separação para seu próprio bloco/modal em Configurações → Perfis.

## Estratégia de fatiamento para implementação (`/feature`)

1. **Commit estrutural separado (se aplicável):** extrair/preparar eventuais arquivos acima de 400 linhas antes da alteração funcional (conforme `AGENTS.md`).
2. **Backend + Migration + Deploy:** `000222`, `internal/cosmetics` (catálogo + handler estático), `internal/user`, `internal/memberprofile`, consultas de membros/conversas/mensagens e atualização de `deploy-vps.sh`.
3. **Pipeline de assets:** gerar e validar os 132 presets em `backend/assets/decorations/`.
4. **Frontend:** `decorationCatalog.ts`, ajuste do `[data-decoration]` no `main.css` e `profileMedia.ts`, separação `NameplateTile` / `DecorationTile` e novo `DecorationModal` + `DecorationGrid` + `DecorationPreview`.

## Verificação de ponta a ponta (TDD e critérios de pronto)

- **Backend Go (`go test ./...`):**
  - `internal/cosmetics`: catálogo com 132 IDs únicos, `ValidDecoration`, `ValidMemberDecoration`, `DecorationURL` (animado vs estático vs `"none"`), handler `/api/decorations/:asset` e `/static` retornando `200 image/webp` com `Cache-Control: immutable`, e `404` para ID inválido ou tentativa de *path traversal* (`..`).
  - `internal/user`: `PUT /users/me/decoration` (válido, `null` e inválido `400`), `DELETE /users/me/decoration`, emissão de `user:update`.
  - `internal/memberprofile`: `PATCH /servers/:id/my-profile` cobrindo os 3 estados (`null` herda, `"none"` oculta no servidor, `<id>` sobrescreve) e ausência das rotas antigas de upload de moldura.
  - Testes de banco para migration `000222` e consultas de membros/conversas/mensagens/ranking.
  - `scripts/deploy-vps.test.mjs` cobrindo o sync de `backend/assets/decorations/`.
- **Frontend (`yarn typecheck && yarn test`):**
  - `decorationCatalog.test.ts`: sincronia exata 1:1 (IDs e flag `animated`) com `backend/internal/cosmetics/decorations.go`, além de checagem no disco garantindo que todos os `.webp` e `-still.webp` esperados existem em `backend/assets/decorations/`.
  - `profileMedia.test.ts` e `cosmetics.test.ts`: preservação de `?v=1` ao resolver `/static` e ausência da máscara circular em `[data-decoration]` (`main.css`).
  - `DecorationModal.test.tsx`, `DecorationGrid.test.tsx`, `DecorationPreview.test.tsx`, `DecorationTile.test.tsx` e atualização de `CosmeticsModal.test.tsx` / `ProfilesSection.test.tsx`.
- **Pipeline obrigatório antes do PR:**
  - `node scripts/affected-tests.mjs pr` (testes afetados, `go vet`, `typecheck`, `check-structure`, `check-design` e `CRAP ≤ 15`) verde.
  - Conferência visual no app em `360 px`, `768 px` e `1280 px` (modal, cartão de perfil, lista de membros parada + hover, e chat).
