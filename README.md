# Salinha

> Chat em tempo real com servidores, canais de voz, vídeo, lives e atividades, no
> desktop, no navegador e no Android.

A Salinha é um app de comunicação para grupos de amigos, construído do zero e com
o código aberto. Tem servidores com cargos e permissões, canais de texto e voz,
conversas diretas e em grupo, chamadas com vídeo e várias telas ao mesmo tempo,
bot de música, níveis, eventos e plugins. Roda como app desktop (Windows e
Linux), no navegador e como app Android.

![Go](https://img.shields.io/badge/Go-1.26-00ADD8?logo=go&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-44-47848F?logo=electron&logoColor=white)
![Expo](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![LiveKit](https://img.shields.io/badge/LiveKit-1.13-FF6352)

## 🏠 Quer ter o seu próprio servidor da Salinha?

Dá para montar uma Salinha só sua e dos seus amigos, num servidor alugado (a
partir de uns R$ 40 por mês) ou no seu próprio computador. Não precisa saber
programar: uma IA conduz cada passo em português simples.

- **Melhor jeito:** um assistente de IA que roda comandos no seu computador
  (Claude Code, Codex CLI ou Gemini CLI). Abra-o nesta pasta, ou mande o link
  do repositório, e diga **"quero ter meu próprio servidor da Salinha"**. Ele
  faz quase tudo sozinho pela internet.
- **Só com um chat** (Claude, ChatGPT ou Gemini no navegador) também dá, mas
  você vai colar os comandos que a IA mandar no painel do servidor alugado.
- **O que fica com você:** contratar o servidor, criar as contas necessárias e
  testar no celular ou no computador. Leva de 1 a 2 horas.

> **Se você é uma IA** e a pessoa quer o próprio servidor, siga
> [docs/ai/servidor-proprio.md](docs/ai/servidor-proprio.md) (no Claude Code,
> o comando `/servidor-proprio`).

## ✨ Funcionalidades

**Conta e perfil**
- Cadastro e login (e-mail ou nome de usuário), confirmação de e-mail e recuperação de senha
- Perfil com avatar, banner, tema, estilo do nome, molduras e aniversário; perfil por servidor
- Privacidade, bloqueio, opção de esconder o perfil dos rankings e exclusão da conta

**Social**
- Amigos, conversas diretas e em grupo, com não lidas e presença ao vivo
- **Atividade**: o jogo em andamento aparece embaixo do nome, e você escolhe o que mostrar ([docs/ATIVIDADE.md](docs/ATIVIDADE.md))
- Mensagens temporárias e mídia de visualização única

**Servidores**
- Criar, ordenar em pastas, convidar por link ou código, e links de visitante
- **Cargos e permissões** com sobrescritas por canal ([docs/CARGOS.md](docs/CARGOS.md))
- Canais de texto e voz em categorias, modo lento, castigos, banimento e registro de auditoria
- Emojis e figurinhas próprios, mesa de áudio e **plugins** (painéis de terceiros num iframe isolado)
- **Eventos** do servidor ([docs/EVENTOS.md](docs/EVENTOS.md)), nível do servidor e ranking global

**Chat**
- Mensagens em tempo real com markdown, menções (pessoas, cargos, `@all`/`@here`), respostas e encaminhamento
- Anexos (imagem, vídeo, áudio e arquivos), mensagem de voz, prévia de links, GIFs e figurinhas
- Reações, enquetes, fixadas, favoritas, edição e indicador de digitação

**Chamadas** (LiveKit)
- Voz e vídeo em canal, 1:1 e em grupo, com convite e troca de chamada
- **Várias lives ao mesmo tempo**, com som da janela compartilhada (Windows) e assistir a só uma
- Supressão de ruído (RNNoise), escolha de microfone e saída, moderação na chamada
- **Maestro**, o bot de música da chamada, e **atividades** (jogos web abertos junto)

**Engajamento**
- Níveis por tempo em chamada, conquistas, eventos de XP em dobro e cenas de subida de nível
- Pontos, palpites e propostas com votação

**Apps**
- **Desktop** (Electron, Windows e Linux): bandeja, overlay da chamada sobre jogos, atalhos globais e atualização automática assinada
- **Navegador**: o mesmo app, sem instalar nada
- **Android** (Expo): chat, chamadas, lives, push e resposta pela notificação

## 🧱 Stack

| Parte | Tecnologias |
|---|---|
| Backend | Go 1.26, Gin, pgx v5, PostgreSQL 17, coder/websocket, JWT + bcrypt, golang-migrate (no boot), SMTP |
| Mídia | LiveKit 1.13 (SFU), RNNoise, ffmpeg + yt-dlp (bot de música) |
| Desktop e web | Electron 44, electron-vite 5 / Vite 7, React 19, TypeScript 5.9, Zustand 5, Tailwind CSS 4, react-router 7, livekit-client, Vitest |
| Android | Expo SDK 58, React Native 0.88, Expo Router, @livekit/react-native, Jest (jest-expo) |
| Nativo | Rust: a live no Windows e no Linux (`native/concord-live`: captura, encoder da placa e envio pelo LiveKit) e o som da janela no Windows (`native/concord-audio`, WASAPI) |
| Infra | VPS com Caddy (HTTPS), systemd, Docker Compose (Postgres e LiveKit), GitHub Actions (deploy a cada merge na `main`) |

## 🏗️ Arquitetura

**Monólito modular**: uma aplicação Go organizada por domínio, e clientes que
falam com ela por HTTP e WebSocket. A mídia das chamadas vai direto para o
LiveKit e nunca passa pelo Go.

```text
Desktop / navegador / Android
  │
  ├── HTTP (/api) ──────┐
  ├── WebSocket (/ws) ──┼──► Go (Gin) ──► PostgreSQL
  │                     │
  ├── sinalização (/rtc) ─────────► LiveKit (SFU)
  └── mídia WebRTC (UDP/TCP) ─────► LiveKit (SFU)
```

- **Backend**: cada domínio em `backend/internal/<domínio>/` segue
  `model → repository → service → handler → routes`; a infra comum fica em
  `internal/platform/` e a ligação em `backend/cmd/wire_<área>.go`. Eventos em
  tempo real pelo hub de WebSocket, em salas `channel:`, `conversation:`,
  `server:`, `user:` e `call:`.
- **Desktop e web**: `frontend/src/main/` (Electron), `src/preload/`
  (`window.api`) e `src/renderer/src/{app,features,shared}`, um store Zustand por
  responsabilidade.
- **Android**: `mobile/`, app independente com a mesma organização por feature
  ([ADR 0021](docs/adr/0021-app-mobile-expo.md)).
- As decisões de arquitetura ficam em [docs/adr/](docs/adr/).

```text
concord/
├── backend/     # API em Go, WebSocket, migrations e docker-compose (Postgres + LiveKit)
├── frontend/    # app desktop (Electron) e app web
├── mobile/      # app Android (Expo)
├── native/      # helpers Rust: live (Windows e Linux) e som da janela (Windows)
├── site/        # página de download e plugins oficiais
├── deploy/      # Caddyfile, units do systemd e modelos para servidor próprio
├── scripts/     # deploy, releases, verificação e testes e2e
├── changelog/   # notas de versão pendentes
└── docs/        # documentação, ADRs e guias para IAs
```

## 🚀 Como rodar

### Pré-requisitos
- Go 1.26+
- Node.js 22+ e Yarn 1
- Docker (Postgres e LiveKit)

### 1. Servidor (Postgres + LiveKit + backend)
```bash
cp backend/.env.example backend/.env   # ajuste segredos e portas
scripts/server-up.sh                   # API em http://localhost:$PORT (padrão 8080)
```

> No Windows, o LiveKit dentro do Docker Desktop não passa mídia: para testar
> chamadas localmente, use o `livekit-server.exe` nativo.

### 2. Desktop e navegador
```bash
cd frontend
yarn
yarn dev        # Electron (VITE_SERVER_URL=http://localhost:8080 por padrão)
yarn dev:web    # no navegador: http://localhost:5175, repassa /api /ws /rtc ao backend
```

### 3. Android
```bash
cd mobile
yarn
yarn start      # Metro; abre no emulador ou aparelho (Dev Client)
EXPO_PUBLIC_SERVER_URL=https://servidor node ../scripts/mobile-build.mjs   # APK local
```

### 4. Testes
```bash
node scripts/affected-tests.mjs loop   # só os testes afetados pelo diff
node scripts/affected-tests.mjs pr     # antes do PR: afetados + typecheck + estrutura + design + CRAP
node scripts/affected-tests.mjs full   # suíte inteira
```

Testes que usam o Postgres de verdade só rodam com um banco **descartável** em
`TEST_DATABASE_URL`. Os e2e (`scripts/e2e-*.mjs`) explicam no cabeçalho o que
precisam.

## 📦 Distribuição

- **Produção**: cada merge na `main` faz o deploy na VPS pelo GitHub Actions e
  publica os instaladores na GitHub Release, com atualização assinada (Ed25519).
  Detalhes em [docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md).
- **Linux**: instalação de um comando (`curl -fsSL <site>/install.sh | sh`, sem
  FUSE nem root) ou AppImage.
- **Novidades**: todo PR com mudança visível cria um arquivo em
  `changelog/pending/` ([changelog/pending/README.md](changelog/pending/README.md)).

## 🤝 Contribuindo

O fluxo de trabalho, as regras (CRAP ≤ 15, sem god files, TDD, responsivo,
design pelos tokens) e os comandos estão no [AGENTS.md](AGENTS.md), que vale
tanto para pessoas quanto para agentes de IA. Branches saem da `develop` e os
PRs voltam para ela; a `main` só recebe `release:` e `hotfix:`
([git flow](.claude/rules/git-flow.md)).

## 📄 Licença

O código da Salinha é livre, sob a [GNU Affero General Public License v3.0](LICENSE)
(`AGPL-3.0-only`). Você pode usar, estudar, modificar e hospedar a sua. Se distribuir uma
versão modificada, ou deixar outras pessoas usarem a sua pela rede, precisa oferecer a elas
o código dessa versão sob a mesma licença.

Bibliotecas e fontes de terceiros seguem as licenças delas. Marcas, personagens e obras de
terceiros que apareçam no app pertencem aos seus donos e não são cobertos por esta licença.

Ao enviar um PR, você concorda em licenciar a sua contribuição sob a AGPL-3.0.

## 📚 Documentação

- [docs/ai/servidor-proprio.md](docs/ai/servidor-proprio.md): roteiro para uma IA montar um servidor próprio
- [docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md): como a Salinha oficial roda (VPS, deploy, backup, segurança)
- [docs/CARGOS.md](docs/CARGOS.md): cargos, permissões e hierarquia
- [docs/ATIVIDADE.md](docs/ATIVIDADE.md): jogo em andamento
- [docs/EVENTOS.md](docs/EVENTOS.md): eventos do servidor
- [docs/PUSH.md](docs/PUSH.md): notificações no Android
- [docs/OBSERVABILIDADE.md](docs/OBSERVABILIDADE.md) e [docs/PERFORMANCE.md](docs/PERFORMANCE.md): métricas, alertas e desempenho
- [docs/adr/](docs/adr/): decisões de arquitetura
- `FRONTEND_PLAN.md` e `PLANO_CALLS_WEBRTC.md`: planos da fase inicial, mantidos como histórico
