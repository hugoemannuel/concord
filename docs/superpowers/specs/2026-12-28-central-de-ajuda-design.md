# Central de Ajuda da Salinha

Data: 2026-12-28.

## Objetivo

Criar a **Central de Ajuda da Salinha** publicada em `https://salinha.bhrx.com.br/ajuda/` — um portal estático de artigos voltado a usuários finais, organizado por categorias e com busca instantânea (no estilo de `support.discord.com/hc/pt-br`).

O acesso à Central de Ajuda ficará disponível em três pontos:

1. **Desktop (Windows e Linux)**: ícone `?` na `TitleBar`, posicionado à esquerda dos botões nativos da janela (ao lado do minimizar), abrindo a página no navegador externo.
2. **Configurações do app (desktop, web e macOS)**: link discreto no rodapé da barra lateral de Configurações (`SettingsNav`), garantindo acesso fácil mesmo nas plataformas em que a `TitleBar` customizada não é exibida.
3. **Site institucional (`site/index.html`)**: link na barra de navegação superior e no rodapé da landing page.

## Decisões

- **Hospedagem estática em `site/ajuda/`**: reaproveita o pipeline de deploy automático que já publica `site/` em `https://salinha.bhrx.com.br/`, sem introduzir infraestrutura adicional nem dependência de backend.
- **Artigos em Markdown compilados em build (`docs/ajuda/` → `site/ajuda/`)**: os textos ficam em `docs/ajuda/<categoria>/<slug>.md` e são compilados por `scripts/ajuda-docs.mjs`, reutilizando `scripts/lib/devDocs/markdown.mjs`. Isso segue exatamente o padrão já consolidado por `docs/dev/` + `scripts/dev-docs.mjs` → `site/dev/`, evita duplicação de parser e dispensa novas dependências (sem necessidade de ADR).
- **Três categorias iniciais**: `basico` ("O básico do Salinha"), `conta` ("Conta e configurações") e `servidores` ("Servidores e moderação"). O catálogo nasce enxuto, cobrindo os fluxos principais sem diluir a manutenção, e permite adicionar novas categorias ou artigos sem alterar a estrutura.
- **Busca local via `busca.json`**: o gerador produz `site/ajuda/busca.json` com título, resumo, categoria, seções (`##`) e texto limpo de cada artigo. A busca roda inteiramente no navegador, sem chamadas de rede extras e com resposta imediata.
- **Tema claro/escuro e layout responsivo (360 / 768 / 1280 px)**:
  - Respeita `prefers-color-scheme` por padrão, com alternância manual persistida em `localStorage`.
  - **360 px (mobile)**: coluna única, barra de busca em largura total, menu de categorias colapsável, índice "Nesta página" recolhível acima do artigo e alvos de toque confortáveis (≥ 40 px).
  - **768 px (tablet)**: grade de 2 colunas nos cartões de categorias na página inicial; no artigo, conteúdo fluido com índice recolhível ou lateral conforme a largura.
  - **1280 px (desktop)**: grade de 3 colunas na página inicial; na página de artigo, layout com navegação lateral de artigos da categoria, coluna de leitura centralizada e índice "Nesta página" fixo à direita.
  - Navegação completa por teclado com foco visível (`focus-visible`) e suporte a `prefers-reduced-motion`.
- **Abertura externa no app**: a constante `HELP_CENTER_URL = 'https://salinha.bhrx.com.br/ajuda/'` fica centralizada junto aos demais links externos (`legalLinks.ts`). No Electron, a abertura usa o mesmo fluxo seguro de links externos (navegador padrão do sistema); na web, abre em nova aba com `rel="noreferrer noopener"`.

## Arquitetura

### Arquivos novos e alterados

```text
docs/ajuda/
  basico/
    primeiros-passos.md
    chat-e-mensagens.md
    voz-video-e-tela.md
    amigos-e-dms.md
    convites.md
  conta/
    ... (artigos de conta e configurações)
  servidores/
    ... (artigos de servidores e moderação)

scripts/
  ajuda-docs.mjs                    # CLI: gera site/ajuda/ e suporta --check
  ajuda-docs.test.mjs               # Testes do gerador e checagem de arquivos desatualizados
  lib/ajudaDocs/
    catalog.mjs                     # Definição das categorias, ordem dos artigos e metadados
    outputs.mjs                     # Monta HTML (home, categorias, artigos), busca.json e assets
    template.mjs                    # Layout HTML (topo, busca, breadcrumbs, índice, tema)
    assets.mjs                      # CSS (claro/escuro, 360/768/1280 px) e JS da busca/tema
  lib/devDocs/
    markdown.mjs                    # Reutilizado diretamente (toHtml, headings, plainText, slugify)

site/
  index.html                        # Links para ajuda/ no menu principal e no rodapé
  ajuda/                            # Saída estática gerada por scripts/ajuda-docs.mjs
    index.html
    busca.json
    ajuda.css
    ajuda.js
    basico/
      index.html
      primeiros-passos.html
      chat-e-mensagens.html
      voz-video-e-tela.html
      amigos-e-dms.html
      convites.html
    conta/
      ...
    servidores/
      ...

frontend/src/renderer/src/
  shared/ui/icons/                  # Ícone HelpIcon (?) em SVG, seguindo o padrão de shared/ui/icons
  shared/ui/TitleBar.tsx            # Botão ? (app-no-drag, focus-ring) à esquerda dos botões nativos
  shared/ui/TitleBar.test.tsx       # Teste do botão de ajuda na TitleBar
  features/legal/lib/legalLinks.ts  # Exporta HELP_CENTER_URL
  features/legal/components/LegalLinks.tsx  # Link discreto "Central de Ajuda" no LegalFooter
```

### Contrato dos artigos em Markdown

Cada artigo em `docs/ajuda/<categoria>/<slug>.md` segue o subconjunto suportado por `scripts/lib/devDocs/markdown.mjs`:

- Linha 1: `# Título do artigo` (usado no `<h1>`, `<title>`, breadcrumbs e `busca.json`).
- Primeiro parágrafo após o `#`: resumo curto exibido nos cartões, nos resultados da busca e na `<meta name="description">`.
- Seções `##` e `###`: compõem automaticamente o índice "Nesta página" com âncoras clicáveis.
- Blocos suportados: parágrafos, listas (`-`, `1.`), tabelas, blocos de código, avisos (`>`), negrito (`**...**`), código inline (`` `...` ``) e links (`[texto](url)`). Sem frontmatter YAML e sem HTML bruto.

## Textos aprovados

### Categorias iniciais

| Slug | Título | Descrição curta |
|---|---|---|
| `basico` | O básico do Salinha | Primeiros passos, chat, voz, vídeo, amigos e convites. |
| `conta` | Conta e configurações | Perfil, privacidade, notificações, atalhos e aparência. |
| `servidores` | Servidores e moderação | Canais, cargos, permissões, eventos e segurança do servidor. |

### Artigos da categoria "O básico do Salinha" (`basico`)

- `primeiros-passos.md` — **Primeiros passos**
- `chat-e-mensagens.md` — **Chat e mensagens**
- `voz-video-e-tela.md` — **Voz, vídeo e transmissão de tela**
- `amigos-e-dms.md` — **Amigos e mensagens diretas**
- `convites.md` — **Convites**

### Rótulos, tooltips e links

- **Botão `?` na `TitleBar`**: `title` e `aria-label` = `"Central de Ajuda"`.
- **Link nas Configurações (`LegalFooter` no `SettingsNav`)**: `"Central de Ajuda"` (junto a `"Termos de uso"` e `"Política de privacidade"`).
- **Links no `site/index.html`**:
  - Barra de navegação superior: `"Ajuda"` → `ajuda/`.
  - Rodapé: `"Central de Ajuda"` → `ajuda/`.
- **Interface da Central de Ajuda**:
  - Título principal da home: `"Como podemos ajudar?"`
  - Placeholder da busca: `"Buscar artigos de ajuda..."`
  - Sem resultados na busca: `"Nenhum artigo encontrado para “{termo}”."`
  - Breadcrumb raiz: `"Central de Ajuda"`
  - Índice lateral do artigo: `"Nesta página"`
  - Alternador de tema: `"Alternar tema claro e escuro"`

## Fora de escopo

- Abertura, acompanhamento ou fila de tickets de suporte e chat ao vivo.
- CMS externo ou painel administrativo web para edição de artigos.
- Tradução para outros idiomas (apenas pt-BR nesta entrega).
- Empacotamento offline dos artigos dentro do instalador do Electron ou do app Android (os apps apenas abrem a URL pública no navegador).

## Verificação de ponta a ponta

1. **Geração e integridade dos artigos**:
   - Executar `node scripts/ajuda-docs.mjs` e confirmar a criação de `site/ajuda/index.html`, páginas de categoria, páginas de artigos e `site/ajuda/busca.json`.
   - Executar `node scripts/ajuda-docs.mjs --check` e confirmar saída com código `0`.
   - Executar os testes unitários do gerador (`scripts/ajuda-docs.test.mjs`) validando parse, índice "Nesta página", links internos e ausência de arquivos desatualizados.
2. **Qualidade e catracas do repositório**:
   - Executar `node scripts/affected-tests.mjs pr` verde (testes afetados, `typecheck`, `check-structure.mjs`, `check-design.mjs` e `crap.mjs`).
3. **Validação visual e responsiva do portal (`site/ajuda/`)**:
   - Servir `site/` localmente e testar nas larguras **360 px**, **768 px** e **1280 px**, nos temas **claro** e **escuro**.
   - Testar a busca instantânea por palavras de título e conteúdo, navegação por breadcrumbs, clique nas âncoras de "Nesta página" e navegação por teclado (`Tab` / `Enter`).
4. **Validação dos pontos de entrada**:
   - No desktop, confirmar que o ícone `?` aparece na `TitleBar` ao lado do minimizar, não atrapalha o arraste da janela (`app-drag`) e abre `https://salinha.bhrx.com.br/ajuda/` no navegador.
   - Nas Configurações (desktop e web), confirmar o link discreto `"Central de Ajuda"` abrindo a mesma URL.
   - Em `site/index.html`, confirmar que os links da navegação e do rodapé levam para `ajuda/`.
