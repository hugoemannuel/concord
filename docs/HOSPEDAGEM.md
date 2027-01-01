# Hospedar a Salinha para os amigos

Este PC é o servidor (backend + Postgres + LiveKit). O **playit.gg** leva o
tráfego da internet até ele sem abrir porta no roteador. Os amigos só baixam e
abrem o `.exe`.

```text
Amigo (.exe) ──► playit ──► este PC
                 ├─ TCP  → backend (API, chat, sinalização /rtc)
                 ├─ UDP  → LiveKit (voz/vídeo/tela)
                 └─ TCP  → LiveKit (fallback de mídia p/ redes que bloqueiam UDP)
```

## 1. Preparar o PC

- **Cabo de rede** (não Wi-Fi) e **sem suspender**: configure o sistema para
  não dormir, nem com a tampa fechada.
- Docker, Go e Node instalados.

## 2. Configurar o servidor

```bash
cp backend/.env.example backend/.env
```

Edite `backend/.env`:

- `JWT_SECRET` e `LIVEKIT_API_SECRET`: gere com `openssl rand -hex 32`. Sem
  `JWT_SECRET` (ou com menos de 32 caracteres, ou o valor do `.env.example`)
  o backend não sobe: não existe mais segredo padrão no código.
- `PORT`: porta do backend. Se a 8080 já estiver em uso, troque (ex.: `8090`).
- `POSTGRES_PORT` e a porta no `DATABASE_URL`: troque se a 5432 estiver em uso.
- As portas do LiveKit e o `LIVEKIT_NODE_IP` saem do passo 3 (só com playit;
  numa VPS, deixe `LIVEKIT_NODE_IP` vazio — seção 7).

## 3. Criar os túneis no playit

1. Baixe o agente do playit (`playit` e `playit-cli`, em
   [playit.gg/download](https://playit.gg/download) ou nas releases do
   [playit-agent](https://github.com/playit-cloud/playit-agent/releases)) e
   coloque no `PATH`. Depois instale os serviços (seção 4) e vincule o agente
   à sua conta. O comando abaixo mostra um link para abrir no navegador:
   ```bash
   scripts/install-services.sh
   playit-cli --socket-path ~/.local/share/playit/playitd.sock setup
   ```
2. No painel do playit.gg, crie **3 túneis**, todos apontando para `127.0.0.1`:

   | Túnel | Tipo | Porta local |
   |---|---|---|
   | Salinha API | TCP | o `PORT` do `.env` (padrão 8080) |
   | Salinha mídia | **UDP** | **igual à porta pública** que o playit der |
   | Salinha mídia TCP | TCP | **igual à porta pública** que o playit der |

   Os dois túneis de mídia precisam ter **porta local = porta pública**, porque
   o LiveKit informa a própria porta aos clientes. Exemplo: se o túnel UDP
   ganhou `abc.gl.at.ply.gg:41234`, a porta local dele também é `41234`.
3. Ponha essas portas no `.env`:
   ```env
   LIVEKIT_UDP_PORT=41234   # porta do túnel UDP
   LIVEKIT_TCP_PORT=41890   # porta do túnel "mídia TCP"
   ```
4. Descubra o IP público do túnel UDP e ponha em `LIVEKIT_NODE_IP`. Aqui o
   valor é necessário: o PC está atrás de NAT, o LiveKit só enxerga IPs
   locais e, sem isso, anunciaria aos amigos um endereço que eles não
   alcançam:
   ```bash
   scripts/playit-ip.sh abc.gl.at.ply.gg
   ```
   Rode também para o túnel "mídia TCP". Se der o **mesmo IP**, o fallback TCP
   funciona; se der outro, só o UDP funciona (normalmente basta).

> Túneis TCP/UDP genéricos exigem o **playit premium** (~US$ 3/mês). A
> alternativa é uma VPS (seção 7). O túnel "mídia TCP" é opcional: só ajuda
> quem está em rede que bloqueia UDP.

## 4. Subir o servidor

```bash
scripts/server-up.sh
```

Sobe Postgres + LiveKit no Docker e roda o backend. Para conferir:
`curl http://127.0.0.1:$PORT/rtc/validate` deve responder `401` (é o LiveKit
recusando a requisição sem token, sinal de que o proxy funciona).

### Rodar sempre (serviços do usuário)

Para o servidor e o playit subirem sozinhos, instale os serviços systemd do
usuário. São três: `concord-server` (backend), `concord-playit` (agente do
playit) e `concord-playit-watchdog` (vigia do túnel):

```bash
scripts/install-services.sh
systemctl --user status concord-server       # ver se está rodando
journalctl --user -u concord-server -f       # logs
journalctl --user -u concord-playit-watchdog # o que o vigia fez
```

O agente do playit às vezes perde a sessão e para de repassar conexões sem
avisar. O vigia testa o endereço público (`PUBLIC_URL` no `.env`) a cada
minuto e reinicia o playit depois de 2 falhas seguidas.

O `concord-server` roda o binário `backend/concord-server`. Depois de
atualizar o código: `cd backend && go build -o concord-server ./cmd &&
systemctl --user restart concord-server`. O Postgres e o LiveKit sobem
sozinhos pelo Docker (`restart: unless-stopped`).

## 5. Publicar o app para os amigos (com atualização automática)

Defina `PUBLIC_URL` no `backend/.env` com o endereço público do túnel
**Salinha API** (ex.: `http://abc-api.gl.at.ply.gg:12345`) e rode:

```bash
scripts/release-win.sh          # ou: scripts/release-win.sh 0.3.0
scripts/release-linux.sh        # usa a mesma versão do package.json, sem incrementá-la
```

**Motor da live no Windows** (`concord-live.exe`, [ADR 0135](adr/0135-live-nativa-no-windows.md)):
ele só compila no Windows, e o `release-win.sh` para se
`frontend/resources/win/concord-live.exe` não existir. O deploy pelo CI já cuida
disso. Do seu PC, refaça o arquivo sempre que `native/concord-live/` mudar, de um
destes jeitos:

- num Windows com Rust e o Visual Studio Build Tools (C++):
  `node native/concord-live/construir-windows.mjs`. Se o caminho do repositório for
  longo, defina antes `CARGO_TARGET_DIR=C:\cl`;
- do CI: `gh run download <id> --name concord-live-win --dir frontend/resources/win`,
  com o id de uma execução do workflow "Live nativa" ou do deploy (o arquivo fica 7 dias).

Para publicar sem ele, com a live pelo Chromium:
`SKIP_NATIVE_LIVE=1 scripts/release-win.sh`.

O script faz quatro coisas:

1. Na primeira vez, gera a **chave de assinatura** em `backend/.release-key`.
   Faça backup dela e não compartilhe: sem ela, os apps já instalados recusam
   as atualizações.
2. Sobe a versão em `frontend/package.json`.
3. Gera e assina o instalador com o endereço e a chave pública embutidos.
4. Publica tudo em `backend/updates/`, que o backend serve em `/updates/`.

**Primeira vez de cada amigo:** mande `frontend/dist/Salinha-<versão>-setup.exe`.
Como o app não é assinado, o Windows mostra "O Windows protegeu o
computador". Basta clicar em **Mais informações → Executar assim mesmo**.

**Linux x64 (recomendado):** mande o link da landing page ou o comando, que
roda no terminal como usuário normal (sem `sudo`):

```bash
curl -fsSL https://salinha.bhrx.com.br/install.sh | sh
```

Ele instala em `~/.local/share/salinha/versions/<versão>/` (um `.tar.gz` por
versão), aponta `~/.local/share/salinha/current` para ela e cria o comando
`~/.local/bin/salinha` e o atalho `~/.local/share/applications/salinha.desktop`.
Não precisa de FUSE, root nem pacote nenhum (só `tar`, `sha512sum` e `curl` ou
`wget`, que toda distribuição traz). O instalador confere tamanho, sha512 e,
com OpenSSL 3, a **assinatura Ed25519** do pacote com a chave pública que o
`deploy-vps.sh` embute nele (`scripts/embed-pubkey.sh`; o CI confere que é a
mesma chave das atualizações). Sem OpenSSL 3 ele só aceita HTTPS; por HTTP
puro, só com a assinatura conferida. O script inteiro fica numa função chamada
na última linha: um download cortado no meio não executa nada.

Daí em diante o próprio app se atualiza: busca o `.sig` primeiro, baixa o
`.tar.gz`, confere sha512 e a assinatura, extrai numa pasta nova (dos mesmos
bytes conferidos) e troca o `current` de uma vez, guardando a versão anterior.
Atualização recusada (assinatura ou pacote inválido) fica anotada com o sha512
e não é baixada de novo; falhas de rede esperam cada vez mais (1 min, 5 min,
30 min, 2 h, até 6 h) em vez de baixar ~140 MB a cada checagem.

**Volta automática:** se a versão nova não confirmar que abriu (o app confirma
após 10 s aberto) em 2 partidas, a 3ª partida volta para a anterior. A versão
ruim vai para `~/.local/share/salinha/bad-versions` e os arquivos dela são
apagados; o app não a oferece de novo, só uma versão estritamente mais nova
(que limpa a lista). Partidas com a Salinha já aberta não contam. Migração (a
mesma versão, vinda do AppImage extraído) e versões ruins nunca instalam
sozinhas ao abrir, só com o clique em Atualizar.

Para outro servidor (só HTTPS): `curl -fsSL https://<endereço>/install.sh | SALINHA_URL=https://<endereço> sh`.
Para remover: `rm -rf ~/.local/share/salinha ~/.local/bin/salinha
~/.local/share/applications/salinha.desktop` (e `sudo rm -f
/etc/apparmor.d/salinha`, se instalou o perfil). Login e configurações ficam em
`~/.config/Concord`. Erros de atualização: `~/.config/Concord/logs/update.log`.

**Sandbox:** sem root não existe o `chrome-sandbox` SUID, então o Chromium usa o
sandbox de user namespaces do kernel, ligado na maioria das distribuições. Dois
casos não deixam:

- **Ubuntu 24.04+ (AppArmor restringe user namespaces):** o instalador
  pergunta *"Instalar perfil do AppArmor para manter a proteção (sandbox)?
  Precisa de sudo. [s/N]"*. Com **s**, grava `/etc/apparmor.d/salinha` (perfil
  mínimo, só para `~/.local/share/salinha/versions/*/salinha`) e o recarrega:

  ```
  abi <abi/4.0>,
  include <tunables/global>

  profile salinha "/home/<você>/.local/share/salinha/versions/*/salinha" flags=(unconfined) {
    userns,

    include if exists <local/salinha>
  }
  ```

  Para fazer depois: rode o instalador de novo e responda **s** (ou
  `SALINHA_APPARMOR=s` sem terminal), ou grave o arquivo acima à mão e rode
  `sudo apparmor_parser -r /etc/apparmor.d/salinha`.
- **Sem o perfil, ou com user namespaces desligados**
  (`kernel.unprivileged_userns_clone=0`, `user.max_user_namespaces=0`): o
  lançador abre com `--no-sandbox` como último recurso, registra em
  `~/.local/share/salinha/launcher.log` e o app mostra **uma vez** o aviso
  *"Proteção do navegador (sandbox) desativada neste sistema — veja como
  ativar"*, com link para a página de download (`#sandbox`). No Debian, os
  user namespaces voltam com `sudo sysctl -w kernel.unprivileged_userns_clone=1`.

`SALINHA_SANDBOX=1` ou `0` força. O lançador também descarta `APPIMAGE`/`APPDIR`
herdados (terminal aberto dentro de outro AppImage), e o app só usa o
electron-updater quando roda de dentro do próprio AppImage montado.

**Quem usa o AppImage extraído** (por exemplo em `~/.local/opt/salinha`, com o
lançador `~/.local/bin/salinha`): rode o mesmo comando uma vez. Ele guarda o
lançador e o atalho antigos em `~/.local/share/salinha/legacy/` e avisa a pasta
antiga, que pode ser apagada. A partir desta versão, um AppImage extraído
também migra sozinho: ele oferece "Atualizar" para a mesma versão, que instala
no layout novo e reabre por ele.

**Linux x64 (AppImage):** `frontend/dist/Salinha-<versão>-x64.AppImage`, ou o
botão da landing page. Nas propriedades do arquivo, permita executar como
programa (ou use `chmod +x`) e abra-o como usuário normal. O AppImage usa o
runtime estático (AppImage/type2-runtime): só precisa do `fusermount3` (FUSE 3),
não da libfuse2. Guarde-o numa pasta sua com permissão de escrita: o
atualizador (electron-updater) substitui o arquivo nessa pasta.

O release Linux usa a mesma chave Ed25519 do Windows e publica o AppImage, o
`.tar.gz`, os `.sig` de cada um, `latest-linux-tar.yml` (o do `.tar.gz`) e
`latest-linux.yml` (o do AppImage), nessa ordem. O Windows continua usando
`latest.yml`.
Para manter versões iguais, execute o release Windows e depois o Linux,
ou passe explicitamente a mesma versão aos dois scripts. Ambos precisam
terminar com sucesso antes de executar o deploy. No CI isso é obrigatório.

**Depois disso, não precisa mandar mais nada.** Para cada versão nova, rode
`scripts/release-win.sh` e depois `scripts/release-linux.sh` de novo:

- O app checa atualizações ao abrir, a cada minuto e quando o servidor avisa
  de versão nova.
- Ele baixa a versão nova em segundo plano, também durante chamada. Na VPS
  com o CI, os arquivos vêm da GitHub Release e não do upload do servidor
  (veja [Atualizações pelo GitHub Releases](#atualizações-do-app-pelo-github-releases)).
- Instaladores sem assinatura válida são recusados.
- Se já estava baixada, a atualização instala ao abrir o app. Com o app aberto,
  aparece **"Nova atualização disponível"** no canto inferior direito, com o
  botão **Atualizar**.

> `scripts/build-win.sh <endereço>` ainda gera um `.exe` avulso (portable +
> instalador), mas sem atualização automática.
> Para um AppImage e um `.tar.gz` avulsos: `scripts/build-linux.sh <endereço>`.

### No app (Linux)

- Chat, voz e vídeo precisam ser validados na distribuição de destino.
- Compartilhamento de tela é **sem áudio**; o helper de áudio é exclusivo do Windows.
- No Wayland, a captura depende do portal de compartilhamento do ambiente gráfico.
- Não há promessa de fechar para a bandeja nem de iniciar com o sistema no Linux.
- Para validar um release: abrir o app (instalação por comando e AppImage),
  entrar na conta, enviar mensagem, testar microfone/câmera e compartilhar tela.
  Depois publicar uma segunda versão e conferir download, assinatura e troca
  (do `current` e do AppImage), inclusive adiamento do download durante
  chamadas. Conferir também uma sessão X11 e Wayland.

### No app (Windows)

- **Fechar a janela** deixa o app na bandeja, como o Discord. Para fechar de
  vez, use **Sair** no ícone da bandeja.
- **Iniciar com o Windows** vem ligado e pode ser desligado nas configurações.
- **Configurações → Voz:** escolha do microfone e da saída de som.
- **Som da tela compartilhada:**
  - Ao compartilhar uma **janela**, vai só o som do app dela (Windows 10 2004
    ou mais novo).
  - Ao compartilhar a **tela inteira**, vai o som do PC todo, menos o da Salinha.

## 6. Testar

- Você (no desktop) e um amigo de **outra rede**: criar conta, virar amigos,
  entrar num canal de voz.
- Duas pessoas compartilhando tela ao mesmo tempo, com som de jogo/vídeo.
- Se a chamada abre mas fica sem áudio/vídeo, quase sempre é porta local ≠
  porta pública no túnel de mídia, ou `LIVEKIT_NODE_IP` errado (no playit) ou
  preenchido (numa VPS, onde deve ficar vazio). Veja `docker logs
  concord-livekit`.
- **Só quem tem IPv6 conecta na call** (quem só tem IPv4 não entra, e o
  LiveKit não mostra erro): num servidor com IP público (VPS), é o
  `LIVEKIT_NODE_IP` preenchido. Esvazie no `.env` e recrie o LiveKit
  (`scripts/deploy-vps.sh --infra root@IP`; derruba as chamadas em andamento).
- Quem está na **mesma rede** que o servidor (o seu desktop) conecta a mídia
  direto pela rede local, sem passar pelo playit.

## 7. Rodar numa VPS (recomendado)

Numa VPS com IP público não precisa de playit, e dá para ter HTTPS de graça.

1. **VPS:** Debian 13 ou Ubuntu 24.04, 2 vCPU, 2–4 GB de RAM, tráfego alto
   (~2–3 TB/mês com telas) e portas UDP liberadas. Datacenter perto do grupo.
2. **Instale** Docker (repositório oficial), `caddy` e `rsync`.
3. **`/opt/concord/.env`** (a partir do `backend/.env.example`):
   - `HOST=127.0.0.1`, para o backend escutar só local, atrás do Caddy;
     com isso o backend confia no `X-Forwarded-For` só quando a conexão vem
     do loopback (o Caddy), e o limite de tentativas de login usa o IP real.
     `TRUSTED_PROXIES` troca essa escolha (veja o `.env.example`);
   - `LIVEKIT_NODE_IP` **vazio** (não ponha o IP da VPS): o LiveKit descobre o
     IP sozinho. Em 2026-10-30, com o IP público preenchido, ele passou a
     ignorar todo pedido de conexão ICE por IPv4 e só quem tinha IPv6
     entrava na call. O valor só é necessário no playit (seção 3);
   - `LIVEKIT_UDP_PORT=7882` e `LIVEKIT_TCP_PORT=7881` (sem túnel, as portas
     são as mesmas);
   - `PUBLIC_URL=https://<seu-endereço>`;
   - os segredos (`JWT_SECRET` e as chaves do LiveKit). Usando os mesmos de
     antes, ninguém perde o login;
   - `UPLOADS_DIR` (opcional; padrão `uploads`, que vira `/opt/concord/uploads`
     porque o serviço roda com `WorkingDirectory=/opt/concord`): fotos, vídeos
     e áudios do chat;
   - `EXTERNAL_IMAGES_MAX_MB` (opcional; padrão 2048): teto das cópias das
     imagens de fora usadas por bots e webhooks (`external-images`, dentro de
     `UPLOADS_DIR`). Cada servidor da Salinha usa até 10% disso.
   - `UPLOADS_MIN_FREE_GB` (opcional; padrão 5): abaixo desse espaço livre no
     disco o servidor recusa uploads novos. Anexo acima de 25 MB (o limite é
     100 MB) já é recusado com o **dobro** disso livre (10 GB no padrão), para
     as fotos do dia a dia continuarem entrando quando o disco aperta
     ([ADR 0162](adr/0162-anexos-de-ate-100-mb.md)).
     Fotos e vídeos novos já são guardados sem a localização. Para os que
     entraram antes disso, `./concord-server clean-media uploads` conta quantos
     têm e `./concord-server clean-media --apply uploads` apaga, com o servidor
     no ar ([ADR 0169](adr/0169-midia-sem-localizacao.md)).
   - `KLIPY_API_KEY` (opcional): chave da aba de GIFs (partner.klipy.com →
     API Keys). Sem ela a aba mostra "GIFs indisponíveis". Os apps chamam a
     KLIPY direto; o servidor só entrega a chave (`GET /api/gifs/config`).
     Detalhes e passo a passo: [ADR 0053](adr/0053-klipy-no-lugar-do-giphy.md).
4. **Endereço com HTTPS sem comprar domínio:** use `<ip-com-hífens>.sslip.io`
   (ex.: `107-174-233-166.sslip.io` aponta para `107.174.233.166`). O `/etc/caddy/Caddyfile`
   é o [`deploy/Caddyfile`](../deploy/Caddyfile) do repositório (veja
   [Caddyfile](#caddyfile-todos-os-endereços-da-vps)). O Caddy tira o
   certificado sozinho. Use o Caddy **2.7 ou mais novo, do repositório
   oficial** (veja [Caddy e o reload](#portas-abertas-na-vps)); o 2.6.2 do `apt`
   do Debian recusa o `stream_close_delay`. O arquivo precisa ser legível pelo
   usuário `caddy` (`chmod 644`).
5. **Serviço do backend:** `/etc/systemd/system/concord-server.service`, com
   `WorkingDirectory=/opt/concord`, `ExecStart=/opt/concord/concord-server` e
   `Restart=always`, mais:
   - o complemento
     [`deploy/concord-server.service.d/zero-downtime.conf`](../deploy/concord-server.service.d/zero-downtime.conf)
     em `/etc/systemd/system/concord-server.service.d/`;
   - o socket [`deploy/concord-server.socket`](../deploy/concord-server.socket)
     em `/etc/systemd/system/` (a porta fica com o systemd e não fecha no
     reinício).

   Numa VPS nova: `systemctl daemon-reload && systemctl enable --now
   concord-server.socket concord-server`. Numa VPS que já roda, siga
   [Ordem dos passos na VPS](#ordem-dos-passos-na-vps).
6. **Do seu PC:** `scripts/deploy-vps.sh root@IP` envia o backend, as
   migrations, o compose, a página de download (`site/`), o app web
   (`frontend/dist-web`, se existir) e as atualizações do app, e reinicia.
   Reiniciar não derruba quem está em chamada, não trava a voz/tela e não
   perde requisição (veja [Reinício sem queda](#reinício-do-backend-sem-queda)).
7. **Publicar versão do app:** `scripts/release-win.sh`, `scripts/release-linux.sh` e depois
   `scripts/deploy-vps.sh root@IP`.

### Caddyfile: todos os endereços da VPS

O [`deploy/Caddyfile`](../deploy/Caddyfile) é a cópia versionada do
`/etc/caddy/Caddyfile` da VPS, com os blocos que estão no ar:

| Bloco | Para quê |
|---|---|
| `107-174-233-166.sslip.io` | `PUBLIC_URL` dos apps desktop: `/rtc*`, `/updates/*` e o backend |
| `74-0-5-252.sslip.io` | `PUBLIC_URL` antigo: chega pela VPS antiga (veja [VPS antiga como repasse](#vps-antiga-como-repasse)) |
| `salinha.bhrx.com.br` | página de download (`/opt/concord/site`), `/updates/*` e `/cobbleverse/*` (pacote de mods e instalador do servidor de jogos Cobbleverse) |
| `concord.bhrx.com.br` | redireciona para `salinha.bhrx.com.br` |
| `app-salinha.bhrx.com.br` | app no navegador (`/opt/concord/web`), `/rtc*`, `/api`, `/ws`, `/mcp`, `/oauth/*`, `/.well-known/oauth-*`, `/updates/*`; também o endereço alternativo do app desktop |

Os dois `bhrx.com.br` estão atrás do proxy do Cloudflare (nuvem laranja) e
funcionam assim, inclusive os WebSockets e o `/rtc` do app web.

- **`/cobbleverse/*`** sai de `/opt/concord/cobbleverse`, fora de `site/` (que o
  deploy recria com `--delete`). O deploy do app não toca nessa pasta: quem
  publica o pacote é o servidor de jogos. O instalador (`.bat`) vai com
  `Content-Disposition: attachment`, senão o navegador mostra o texto dele em
  vez de baixar. O Cloudflare guarda cópia dos `.jar` e `.zip` pelo endereço
  completo, então cada arquivo do pacote é pedido com `?v=<início do sha1>`.

- **`/rtc*` vai direto para o LiveKit** (`127.0.0.1:7880`, o `LIVEKIT_PORT`),
  sem passar pelo backend. Antes, a sinalização do LiveKit passava pelo
  backend: cada deploy cortava essa conexão, o cliente fazia um "ICE restart"
  e a voz e a tela de todo mundo travavam por 0,3–1 s ao mesmo tempo. O app já
  pede `/rtc` no mesmo endereço da API, então funciona **sem atualizar o app**.
  Está no bloco do `PUBLIC_URL` e no app web (`import salinha_rtc`);
  um bloco novo que sirva o app precisa do mesmo `import`.
- **`/updates/*`:** os manifestos (`latest*.yml`) vêm do disco
  (`/opt/concord/updates`); os instaladores, `.blockmap` e `.sig`
  (`Salinha-<versão>-…`) respondem `302` para a GitHub Release da versão
  (veja [Atualizações pelo GitHub Releases](#atualizações-do-app-pelo-github-releases)).
- **`/mcp`, `/oauth/*` e `/.well-known/oauth-*`** vão para o backend: é por eles que
  uma IA se liga à conta de alguém ([ADR 0130](adr/0130-mcp-e-oauth-dentro-do-monolito.md)).
  O endereço que os programas recebem é o `APP_URL`; `MCP_PUBLIC_URL` só muda isso
  quando o backend atende noutro endereço (no dev). Conferir depois de aplicar:
  `curl https://app-salinha.bhrx.com.br/.well-known/oauth-protected-resource`.
- **Sem health check ativo:** com o socket do systemd, a porta do backend não
  fecha no reinício; o Caddy conecta na hora e a requisição espera na fila até
  o processo novo atender. `lb_try_duration 15s` só entra com o backend parado
  de verdade.
- **`keepalive off`** com o backend: no desligamento ele fecha as conexões
  ociosas, e um POST mandado numa conexão reaproveitada daria 502.
- O proxy `/rtc` do backend continua para o PC de casa com playit (um túnel
  TCP só, sem Caddy). Lá, reiniciar o backend ainda trava a voz por um instante.

### VPS antiga como repasse

Em 2026-12-21 a produção saiu de `74.0.5.252` (São Paulo) para
`107.174.233.166` (Dallas). A VPS antiga ficou só com o Caddy, com o
[`deploy/Caddyfile.repasse`](../deploy/Caddyfile.repasse): ela recebe quem ainda
chega pelo IP antigo e manda para a nova. Backend, Postgres, LiveKit e backup
estão desligados nela; o banco parado no volume do Docker é o retrato do momento
da virada (não suba de novo: seriam dois bancos diferentes).

- **IP de verdade:** o `deploy/Caddyfile` confia no `X-Forwarded-For` só de
  `74.0.5.252` (`trusted_proxies`), e o `.env` tem
  `TRUSTED_PROXIES=127.0.0.1,::1,74.0.5.252`. Sem os dois, todo mundo que passa
  pelo repasse divide o mesmo limite por IP.
- **Certificado:** o repasse fala com a nova pelo nome
  `107-174-233-166.sslip.io`, que a nova renova sozinha.
- **Quando desligar:** (1) o DNS de `app-salinha`, `salinha` e `concord`
  aponta para `107.174.233.166`; (2) saiu uma versão do app desktop depois da
  troca do `PUBLIC_URL` e quase todos atualizaram. Quem sobrar cai sozinho no
  endereço alternativo (`app-salinha.bhrx.com.br`).
- **Depois de desligar:** tire o `trusted_proxies`, o bloco
  `74-0-5-252.sslip.io` e a linha `TRUSTED_PROXIES`: o IP pode passar a ser de
  outra pessoa.

### Portas abertas na VPS

Só ficam abertas para a internet as portas que o app usa: `22` (SSH), `80` e
`443` TCP/UDP (Caddy: HTTPS e o redirecionamento do HTTP) e as do LiveKit
(`7881/tcp`, `7882/udp` e as UDP dos candidatos ICE). Postgres, a API do
LiveKit, o Prometheus, o admin do Caddy e o backend ficam em `127.0.0.1`.
Confira com `ss -tulnp`.

- **`:8080` (HTTP puro) saiu em 2026-10-31.** Era o repasse dos apps que
  ainda falavam com o endereço do playit, e servia o app inteiro (API, WS com
  o token na URL, `/rtc`, updates) sem criptografia. Antes de tirar: o Caddy
  não tem access log e o journal do backend não guarda o Host (e só cobre
  ~2 dias), então não há como ver 2 semanas de uso; a evidência foi o journal
  do Caddy de 14 dias (nada da 8080), zero conexões no conntrack (que guarda
  conexões estabelecidas por até 5 dias), zero conexões abertas e zero SYN
  em amostras com `tcpdump` (com a 443 ativa na mesma hora), e nenhum agente
  do playit rodando (o `concord-relay` do PC de casa ainda existe, mas sem o
  playit nada de fora chega nele; pode ser removido com
  `docker rm -f concord-relay`). Para voltar, recoloque o bloco
  `:8080 { import salinha_app }` e aplique com o `scripts/apply-caddyfile.sh`.
- **LLMNR desligado em 2026-10-31.** O `systemd-resolved` escutava a `5355`
  (TCP e UDP, em `0.0.0.0` e `[::]`) para resolução de nomes na rede local,
  que não tem uso numa VPS. Drop-in em
  `/etc/systemd/resolved.conf.d/10-sem-llmnr.conf`:

  ```ini
  [Resolve]
  LLMNR=no
  ```

  Depois: `systemctl restart systemd-resolved`, conferir que `ss -tulnp | grep 5355`
  não mostra nada, que `getent hosts github.com` resolve e que backend
  (`curl 127.0.0.1:8090/healthz`) e LiveKit (`curl 127.0.0.1:7880/`) seguem
  respondendo.
- **SSH só por chave (2026-11-01).** O provedor deixa `01-meteorcloud.conf` e
  `50-cloud-init.conf` ligando a senha, e no sshd vale o primeiro valor lido;
  por isso o drop-in tem nome que vem antes deles,
  `/etc/ssh/sshd_config.d/00-salinha.conf`:

  ```
  PasswordAuthentication no
  KbdInteractiveAuthentication no
  PermitRootLogin prohibit-password
  ```

  Depois: `sshd -t && systemctl reload ssh`. Antes de mexer, confira que a sua
  chave está em `/root/.ssh/authorized_keys` e teste uma conexão nova por chave
  com a atual ainda aberta. Eram ~13 mil tentativas de senha por dia.
- **fail2ban (2026-11-01):** `/etc/fail2ban/jail.d/salinha-sshd.local`
  (`backend = systemd`, 5 erros em 10 min = 1 h de bloqueio). Ver com
  `fail2ban-client status sshd`.
- **Firewall (2026-11-01):** tabela nft própria, `/etc/salinha-firewall.nft`,
  carregada pelo `salinha-firewall.service` (habilitado no boot). Entra só o
  que foi aberto acima (`22`, `80`, `443` TCP, `443` UDP, `7881/tcp`,
  `7882/udp`) mais conexões já estabelecidas, `lo`, as pontes do Docker e
  ICMP. É uma tabela separada (`inet salinha_fw`), então não apaga nem mexe nas
  regras do Docker; **nunca use um `/etc/nftables.conf` com `flush ruleset`**,
  que derrubaria a rede dos containers. Para abrir uma porta nova: edite o
  arquivo, `nft -c -f /etc/salinha-firewall.nft` e
  `systemctl restart salinha-firewall`. Para testar uma mudança sem risco de
  ficar trancado: `systemd-run --unit=salinha-fw-rollback --on-active=600 nft
  delete table inet salinha_fw` antes de aplicar e `systemctl stop
  salinha-fw-rollback.timer` depois de conferir (SSH novo, site, e alguém
  entrando numa call com áudio).

**Caddy e o reload.** A VPS roda o Caddy do repositório oficial (Cloudsmith),
**2.11.7 desde 2026-11-01** (antes, o 2.6.2 do Debian). O `deploy/Caddyfile`
tem `stream_close_delay 12h` nos `reverse_proxy` de `salinha_rtc` e
`salinha_backend`: num `systemctl reload caddy`, os WebSockets abertos (chat e
sinalização do LiveKit) continuam na config antiga por até 12 h em vez de cair
na hora, e quem reconecta já cai na config nova. Sem isso (o 2.6.2 não tem a
opção), **todo reload fechava todos os WebSockets**: o chat reconectava em
instantes e quem estava em chamada perdia a sinalização (a chamada reconectava
com uma travada de ~1 s). Testado no 2.11.7: WebSocket parado por mais de
1 min não cai (os timeouts de inatividade do 2.11.6 só cortam escrita
travada), o reload mantém o WebSocket aberto e `stop`/`restart` fecha tudo na
hora (sem esperar as 12 h; a unidade tem `TimeoutStopSec=5s`). O script abaixo
continua conferindo que ninguém está em chamada, por garantia.

Parar ou reiniciar o Caddy (inclusive a atualização do pacote) ainda fecha
todos os WebSockets: faça com ninguém em chamada. O pacote do Cloudsmith não
entra no `unattended-upgrades` (que só pega o Debian), então atualizar é
manual. Para instalar numa VPS nova ou atualizar:

```bash
apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
apt update
# Antes de trocar: valide o Caddyfile com o binário novo, sem instalar.
cd "$(mktemp -d)" && apt-get download caddy && dpkg-deb -x caddy_*.deb x &&
  x/usr/bin/caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
# Guarde o pacote atual (volta: dpkg -i ou apt install --allow-downgrades caddy=<versão>).
cp /var/cache/apt/archives/caddy_*.deb /root/ 2>/dev/null; cp -p /usr/bin/caddy /root/caddy-$(caddy version | cut -d' ' -f1).bin
# confold: mantém o /etc/caddy/Caddyfile da VPS (o pacote traz um de exemplo).
apt-get install -y -o Dpkg::Options::=--force-confold caddy   # reinicia: os WebSockets caem uma vez
caddy version
curl -s -o /dev/null -w '%{http_code}\n' https://107-174-233-166.sslip.io/rtc/validate   # 401
```

Mudanças do 2.6 para o 2.11 que importam aqui (o `caddy adapt` do nosso
Caddyfile gera o mesmo JSON nas duas versões): cabeçalhos da requisição
limitados a 16 KiB (`431` acima disso; os tokens vão na URL, bem menores) e
cabeçalhos com `_` ou `.` no nome descartados (o app não usa nenhum).

**Aplicar o Caddyfile:** use o script, que roda na VPS, nesta ordem: valida o
arquivo; confere que o backend responde `/healthz`; confere no banco que
ninguém está em chamada (senão para, a não ser com `--force`); guarda backup
do atual; recarrega; testa `/rtc/validate` = 401 (o LiveKit), `/healthz`,
`/updates/latest.yml` e o instalador que ele cita (seguindo o redirect para o
GitHub) pelo `PUBLIC_URL` e `/rtc/validate` nos endereços de `--also`; se algo
falhar, volta o backup.

```bash
scripts/apply-caddyfile.sh --also https://app-salinha.bhrx.com.br root@IP deploy/Caddyfile
```

### Atualizações do app pelo GitHub Releases

Decisão e alternativas: [ADR 0028](adr/0028-atualizacoes-pelo-github-releases.md).
A cada deploy da `main`, o CI:

1. gera e assina os instaladores (`release-win.sh`, `release-linux.sh`) em
   `backend/updates/`;
2. publica a **GitHub Release `v<versão>`** (`scripts/github-release.mjs`, com o
   `GITHUB_TOKEN` do Actions): cria rascunho com instaladores, `.blockmap`,
   `.sig` e `latest*.yml`, e só então a torna pública e "Latest". As notas são
   as entradas do `changelog/next.md` que a release anterior não trouxe.
   Re-run na mesma versão apaga a release e a tag e cria de novo;
3. envia tudo para a VPS (`deploy-vps.sh`), com os `latest*.yml` por último,
   depois do backend novo no ar, como antes. A cópia dos instaladores na VPS
   fica só como reserva: o Caddy não a serve;
4. confere (`Conferir`) que os arquivos abrem seguindo o redirect e que a
   release tem cada arquivo dos manifestos.

Os apps (todas as versões), o `install.sh` e a página de download continuam
lendo `<servidor>/updates/latest*.yml`; os arquivos pesados chegam pelo `302`
do Caddy para `github.com/hugoemannuel/concord/releases/download/v<versão>/`.
A assinatura Ed25519 (`.sig`) é conferida como sempre. Downloads de assets de
repo público não contam no limite da API do GitHub.

**Transição (uma vez):** depois do primeiro deploy com este fluxo (a versão no
ar já tem release no GitHub), aplique o Caddyfile com ninguém em chamada:

```bash
gh release view v$(curl -fsS https://107-174-233-166.sslip.io/updates/latest.yml | awk '/^version:/ {print $2}') -R hugoemannuel/concord
scripts/apply-caddyfile.sh --also https://app-salinha.bhrx.com.br root@IP deploy/Caddyfile
```

Antes disso tudo segue saindo do disco. O script volta o backup se o
instalador da versão atual não abrir pelo redirect.

**Rollback (GitHub fora do ar, repo privado ou release com problema):** tire do
`deploy/Caddyfile` as duas linhas do `@release` (o `path_regexp` e o `redir`)
e aplique com o `apply-caddyfile.sh`. A VPS volta a servir os arquivos do
disco na hora, sem build novo nem mudança nos apps. Para publicar versões
nesse meio-tempo sem o GitHub, comente o passo `GitHub Release` do workflow.
Uma versão ruim já publicada se corrige como antes: com uma versão mais nova
(o app não volta de versão). Release no GitHub com problema e versão ainda não
anunciada na VPS: `gh release delete v<versão> --cleanup-tag`.

**Repo mudou de dono ou de nome:** troque o endereço no `redir` do Caddyfile;
o GitHub redireciona nomes antigos por um tempo.

### Porta do backend com o systemd

Sem o socket, o backend fecha a porta ao reiniciar e o Caddy repete a conexão
até o processo novo abrir. Repetir funciona para GET, mas o Caddy não consegue
repetir um POST cujo corpo já leu (testado no 2.6.2 e no 2.10.2): uma mensagem
mandada no meio do deploy dava 502. Com o
[`deploy/concord-server.socket`](../deploy/concord-server.socket), o systemd
segura a porta `127.0.0.1:8090` e a passa ao backend a cada subida
(`LISTEN_FDS`): a porta nunca fecha, as conexões esperam na fila do kernel e o
processo novo atende quando fica pronto. O backend ignora `HOST`/`PORT` do
`.env` quando recebe o socket, então o `ListenStream` tem que ser o endereço
que o Caddy usa. Sem o socket (PC de casa, `go run`), ele escuta sozinho como
antes.

Ativar numa VPS que já roda (uma vez, depois de um deploy desta versão, com
ninguém em chamada: a porta fica fechada por ~1 s). O deploy não envia
`deploy/`, então primeiro, **do PC**, na pasta do repositório:

```bash
scp deploy/concord-server.socket deploy/concord-server.service.d/zero-downtime.conf root@IP:/opt/concord/
```

Depois, **na VPS**, cole o bloco inteiro. Ele para no primeiro erro (se algo
falhar depois de parar o serviço, sobe o serviço de novo) e só imprime
`socket ativo` no fim se tudo passou:

```bash
bash -euo pipefail <<'EOS'
trap 'echo "ERRO na linha $LINENO: parei aqui; subindo o serviço de novo" >&2; systemctl start concord-server || true' ERR
cd /opt/concord
# Os arquivos que o scp mandou:
test -f concord-server.socket
test -f zero-downtime.conf
# O binário no ar e o .good sabem usar o socket (deploy desta versão):
grep -aq concord-capability:socket-activation-v1 concord-server
grep -aq concord-capability:socket-activation-v1 concord-server.good
# O .prev ainda é o binário de antes desta versão, que não sobe com o socket:
cp -f concord-server.good concord-server.prev
mkdir -p /etc/systemd/system/concord-server.service.d
install -m 644 concord-server.socket /etc/systemd/system/
install -m 644 zero-downtime.conf /etc/systemd/system/concord-server.service.d/
systemctl daemon-reload
systemctl stop concord-server
systemctl enable --now concord-server.socket
systemctl start concord-server
for _ in $(seq 30); do curl -fs -m 1 -o /dev/null http://127.0.0.1:8090/healthz && break; sleep 1; done
curl -fsS -m 2 http://127.0.0.1:8090/healthz; echo                                  # {"status":"ok"}
journalctl -u concord-server --since -2min --no-pager | grep "socket do systemd"    # "servidor pronto em … (socket do systemd)"
echo "socket ativo"
EOS
```

O backend precisa ser desta versão ou mais nova: um binário antigo não sabe
usar o socket e não sobe (porta ocupada). Por isso o socket entra **depois** de
um deploy desta versão, e o `cp` acima troca o `.prev`, que até o próximo
deploy ainda seria o binário antigo. Com o socket ativo, o deploy recusa (sem
trocar nada) um binário que não sabe usá-lo e não volta para um assim; veja
[Voltar a uma versão antiga](#voltar-a-uma-versão-antiga).

**Manutenção com o socket:**

- **Parar o backend de vez:** `systemctl stop concord-server.socket
  concord-server`. Parar só o serviço não basta: a próxima conexão (o Caddy, um
  app) o sobe de novo. Para voltar: `systemctl start concord-server.socket
  concord-server`.
- **Não reinicie só o socket** com o serviço no ar: o processo ainda segura a
  porta e o socket não consegue reabri-la. Para mudar o
  `concord-server.socket`: pare os dois, `systemctl daemon-reload` e suba os
  dois (com ninguém em chamada).
- **Porta:** com o socket, o backend ignora `HOST`/`PORT` do `.env`; vale o
  `ListenStream`. O deploy e o `apply-caddyfile.sh` leem a porta do socket
  quando ele está ativo.

### Reinício do backend sem queda

O deploy reinicia o backend (`systemctl restart concord-server`). Com o
SIGTERM, o backend:

1. para de aceitar conexões (com o socket, as novas esperam na fila do kernel);
2. fecha o WebSocket do chat de cada app com o código **1012** ("servidor
   reiniciando"), sem tirar ninguém da chamada nem marcar ninguém offline. O
   1012 sai na hora; espera no máximo 500 ms o "ok" de cada app (um notebook que
   dormiu nunca responde);
3. corta na hora os downloads longos (atualização pelo backend, vídeo/áudio do
   chat em `/api/media`), que o app retoma com Range;
4. dá até 3 s para as requisições comuns em andamento (API, uploads) e fecha à
   força o que sobrar. Um upload grande que esteja no meio nessa hora falha e o
   app mostra o erro.

O processo novo só sobe depois que o antigo sai, então essa espera é o tempo
sem backend: no E2E, ~0,55 s com um download travado e um WebSocket morto
(antes: 10 s). O processo novo espera o banco por até 30 s, recarrega as
chamadas do banco, com o mudo/ensurdecido, o silenciar/ensurdecer de
moderador e quem está transmitindo de cada participante (ficam salvos em
`call_participants`), e só então atende: os ícones de mudo e o selo LIVE não
piscam, e um deploy não libera quem um moderador silenciou. Se não conseguir
ler as chamadas, não fica pronto (nada é encerrado por causa de um erro de
leitura): tenta de novo por até 30 s e então sai com erro.

O app, ao receber o 1012, reconecta em 100–300 ms e não mostra aviso;
"Reconectando ao servidor…" só aparece se a conexão ficar fora por mais de
3 s. Ao reconectar, recupera o que se perdeu na queda, sem som, notificação nem
reconexão da mídia: mensagens novas das salas que estavam carregadas (sem
duplicar; só o que é mais novo que a última mensagem conhecida conta como não
lido), presença, conversas, servidores e canais, amigos (3 s depois, quando os
outros apps também voltaram), a lista dos canais de voz e o estado da chamada
(canal ou DM). Reenvia o próprio mudo/ensurdecido e se está transmitindo. Um
404 ao ler a chamada só fecha a DM ou troca a sala do canal se repetir por
~4 s e não houver mais ninguém na sala de mídia.

`GET /healthz` responde `200` só com o servidor pronto (banco respondendo e
chamadas recarregadas) e `503` enquanto desliga. Não aparece no log. É público
de propósito (o `apply-caddyfile.sh` confere pelo endereço de fora) e
inofensivo: só diz `ok`/`starting`/`stopping`/`database unavailable`, e o banco
é consultado no máximo uma vez por segundo, por mais que batam nele.

**O deploy** (`scripts/deploy-vps.sh`), depois de enviar os arquivos:

1. com o socket ativo, recusa um binário que não sabe usá-lo (uma versão de
   antes desta), sem trocar nada;
2. aplica as migrations com o binário novo (`concord-server.new migrate`, até
   120 s, da pasta `migrations.new`) com o antigo ainda no ar; se falharem, para
   sem tocar em nada;
3. guarda o último binário que passou no `/healthz` em `concord-server.prev`,
   troca, roda `systemctl reset-failed` e reinicia;
4. espera o `/healthz` por até 30 s no relógio (com o socket as requisições
   ficam na fila esse tempo todo, então o prazo é total, não por tentativa).
   Passou: o binário vira `concord-server.good`. Não passou: guarda o novo em
   `concord-server.failed`, **volta sozinho para o `.prev`**, reinicia, espera
   até mais 30 s e sai com erro;
5. só com o backend novo no ar publica a página de download, o app web e os
   manifestos (`latest*.yml`): nenhum app baixa uma versão cujo backend falhou.

**systemd** ([`zero-downtime.conf`](../deploy/concord-server.service.d/zero-downtime.conf)):
`KillSignal=SIGTERM`, `TimeoutStopSec=15` (o backend leva até 10 s no pior caso),
`RestartSec=1` com `StartLimitIntervalSec=0` (sem isso, cinco falhas em 10 s
fariam o systemd desistir de vez), `After=`/`Wants=docker.service` e
`Wants=`/`After=concord-server.socket` (`Wants` e não `Requires`: sem o arquivo
do socket o serviço ainda sobe, escutando sozinho). No PC de casa,
`scripts/install-services.sh` gera o serviço com o mesmo desligamento e sem
limite de reinícios (sem socket).

### Ordem dos passos na VPS

Para uma VPS que já roda a versão anterior. Cada passo diz quando pode ser
feito.

1. **Deploy desta versão** (qualquer hora; o CI ao chegar na `main` — ele só
   faz deploy da `main` — ou `scripts/deploy-vps.sh root@IP` do PC). A
   produção está na versão 29, então só a migration `000030` (estado de
   voz/tela de quem está na chamada, só de expandir) entra, antes do
   reinício, com o binário antigo no ar. Esse deploy ainda trava a voz
   uma vez, como antes (o Caddy ainda manda `/rtc` pelo backend). O aviso
   `docker-compose.yml/.env mudou: postgres … --infra` é esperado (versão fixa
   do Postgres) e se repete até o passo 5.
2. **Conferir:** `curl -s http://127.0.0.1:8090/healthz` → `{"status":"ok"}`.
3. **Socket e complemento do systemd** (com ninguém em chamada; a porta fecha
   por ~1 s): [Porta do backend com o systemd](#porta-do-backend-com-o-systemd).
   Inclui conferir que o binário no ar sabe usar o socket e
   Começa com um `scp` do PC (o deploy não envia `deploy/`), confere que o
   binário no ar sabe usar o socket e faz
   `cp -f concord-server.good concord-server.prev` (senão o `.prev` continua o
   binário antigo, que não sobe com o socket).
4. **Caddyfile** (com ninguém em chamada; o script confere):
   `scripts/apply-caddyfile.sh --also https://app-salinha.bhrx.com.br root@IP deploy/Caddyfile`.
   Antes, confira que `/opt/concord` e `/opt/concord/updates` são legíveis pelo
   usuário `caddy` (`chmod o+x /opt/concord; chmod -R o+rX /opt/concord/updates`).
5. **Opcional, num horário calmo:** `scripts/deploy-vps.sh --infra root@IP`
   aplica o `postgres:17.11` (recria só o Postgres; as chamadas seguem, o
   backend espera o banco). Antes: `docker exec concord-postgres postgres
   --version` (de qual versão sai), as notas das versões puladas (procure
   "REINDEX") e um `pg_dump` na hora.
6. **Caddy ≥ 2.7** pelo repositório oficial (feito em 2026-11-01: 2.11.7) e
   depois o Caddyfile com `stream_close_delay` (seção do Caddyfile acima).

**Voltar atrás um deploy** (o deploy já faz isso sozinho quando o novo não
sobe). Com o socket ativo, só volte para um binário que sabe usá-lo:

```bash
cd /opt/concord
if ! systemctl is-active -q concord-server.socket || grep -aq concord-capability:socket-activation-v1 concord-server.prev; then
  # -f: o binário no ar está em execução; sem -f o cp falha ("Text file busy")
  # e o restart sobe o mesmo binário de novo.
  cp -f concord-server concord-server.failed && cp -f concord-server.prev concord-server
  systemctl reset-failed concord-server; systemctl restart concord-server
  sleep 2; curl -s http://127.0.0.1:8090/healthz                                # {"status":"ok"}
else
  echo "NÃO: o .prev não sabe usar o socket ativo (veja Voltar a uma versão antiga)"
fi
```

As migrations não voltam (são só de expandir; o binário anterior funciona com
elas). O Caddyfile anterior fica em `/etc/caddy/Caddyfile.bak-<data>`.

### Voltar a uma versão antiga

Uma versão de antes do socket (um revert deste PR, um hotfix de uma branch
antiga) não sobe com o `concord-server.socket` ativo: o deploy recusa e diz
isso, sem trocar nada. O CI só faz deploy da `main`, então um
`workflow_dispatch` numa branch ou tag antiga não chega à VPS. Para instalar
uma assim, primeiro tire o socket (com ninguém em chamada; a porta fecha por
~1 s):

```bash
systemctl stop concord-server.socket concord-server
systemctl disable concord-server.socket
rm /etc/systemd/system/concord-server.socket                                    # o Wants= do complemento ignora um socket que não existe
systemctl daemon-reload
systemctl start concord-server                                                  # o binário atual escuta sozinho na PORT do .env
curl -s http://127.0.0.1:8090/healthz                                           # {"status":"ok"}
```

O `PORT` do `.env` tem que ser `8090` (o endereço do Caddy). **Não use
"Re-run" num Deploy do GitHub Actions de antes desta versão:** ele usa o
`deploy-vps.sh` antigo, que não tem a checagem do socket, e instalaria um
binário que não sobe enquanto o socket estiver ativo. Depois faça o
deploy da versão antiga: ela não traz a volta automática nem a checagem do
socket. Para voltar ao socket, siga
[Porta do backend com o systemd](#porta-do-backend-com-o-systemd) de novo.

### Conferir que o deploy não foi percebido

Durante um deploy, com alguém em chamada:

- no app, **não** aparece "Chamada reconectada.", "Reconectando a chamada…",
  "Reconectando ao servidor…" nem "<nome> saiu da chamada";
- no console do app (Ctrl+Shift+I → Console), **não** aparecem
  `signal disconnected`, `resuming signal connection` nem
  `triggering ICE restart` (é o que travava a voz);
- o selo LIVE e os ícones de mudo na lista do canal de voz não piscam;
- uma mensagem mandada no meio do deploy aparece uma vez para todo mundo, e
  as não lidas das outras salas não pulam;
- na VPS: `journalctl -u concord-server -n 20` mostra `servidor desligado` e,
  logo depois, `servidor pronto em … (socket do systemd)`; a saída do deploy
  termina com `backend no ar (/healthz ok)`.

O teste automático disso é o `scripts/e2e-restart-call.mjs` (Caddy 2.6.2 com
os trechos do `deploy/Caddyfile`, a porta segurada como pelo socket, backend,
LiveKit e dois navegadores; o cabeçalho do script explica como subir).

### Migrations: expandir e contrair

As migrations (`backend/migrations`) rodam **antes** de o binário novo
atender: o deploy roda `concord-server.new migrate` com o binário antigo
ainda no ar e só reinicia se elas passarem (se falharem, o backend no ar não é
tocado). Na subida, o binário confere de novo (sob um *advisory lock*) e só
abre a porta depois. Isso significa que **o binário antigo roda com o schema
novo**: durante o deploy e num rollback
(`mv concord-server.prev concord-server && systemctl restart concord-server`,
que não desfaz migration nenhuma). Por isso:

1. **Só acrescentar** na release que precisa: tabela nova, coluna que aceita
   `NULL` ou tem `DEFAULT`, índice novo. O `INSERT` do código antigo, que não
   conhece a coluna, tem que continuar funcionando.
2. **Nunca apagar nem renomear** na mesma release que para de usar. Release N:
   o código para de ler e escrever a coluna. Release N+1 (ou depois): a
   migration apaga.
3. **Renomear é acrescentar + copiar + apagar**, em releases separadas:
   coluna nova; código grava nas duas e lê da nova (com os dados copiados);
   depois apaga a velha.
4. **Restrições novas** (`NOT NULL`, `CHECK`, `UNIQUE`, tipo mais estreito) só
   depois que nenhum binário no ar grava valores que as violem.
5. **Curtas** (menos de ~100 ms): cada migration roda numa transação e trava a
   tabela. Dados grandes se migram em lotes pelo código, não na migration.
   `CREATE INDEX CONCURRENTLY` não roda dentro da transação do migrador.
6. **Idempotentes** (`IF NOT EXISTS`, `IF EXISTS`): o migrador trata "já
   existe" como aplicada.
7. Escreva o `.down.sql`, mas não conte com ele num rollback: quem volta é o
   binário, e ele tem que aguentar o schema novo (regra 1).
8. Números de migration são únicos e **crescem na ordem em que chegam à
   VPS**: o migrador guarda só a última versão aplicada, então com duas
   branches usando o mesmo número uma nunca roda, e uma migration com número
   menor que a última aplicada (ex.: `000029` mesclada depois de um deploy da
   `000030`) também nunca roda. Renumere ao juntar. Proteções: o backend não
   sobe com dois arquivos de mesmo número e avisa alto no log quando uma
   migration de número menor que a versão do banco nunca rodou; e
   `scripts/check-migrations.mjs` reprova número repetido ou migration nova
   que não fique acima da maior do destino em três lugares: no
   `affected-tests pr` (contra a `develop`), no PR de release (`pr-main.yml`,
   contra a `main`) e no deploy (contra a main anterior, antes de tocar a VPS).

### Postgres e LiveKit não são recriados no deploy

O LiveKit roda sem Redis: as salas só existem na memória dele, então
**recriar o container do LiveKit derruba todas as chamadas**. Recriar o
Postgres derruba o backend por alguns segundos. Por isso o deploy:

- sobe só o que estiver parado ou faltando (`docker compose up -d --no-recreate`);
- compara a configuração nova de cada serviço (o hash que o Compose usa para
  decidir recriar) com a dos containers rodando. Se algo mudou no
  `docker-compose.yml` ou no `/opt/concord/.env` (imagem, portas, `LIVEKIT_*`,
  `POSTGRES_*`), ele **avisa, mantém o compose antigo e segue só com o
  backend**. No GitHub Actions o aviso aparece como *warning* no resumo do job;
- só recria com `--infra`. Rode quando ninguém estiver em chamada:
  ```bash
  scripts/deploy-vps.sh --infra root@IP
  ```

O `--infra` recria **todo** serviço cuja configuração mudou. Na VPS o Postgres
ainda roda `postgres:17` (o `postgres:17.11` do compose não foi aplicado), então
um `--infra` recria o Postgres junto. Para trocar só o LiveKit (foi assim a
1.13.10 → 1.13.11, em 2026-11-01), com ninguém em chamada, mande o compose novo e
recrie só ele:

```bash
rsync -az backend/docker-compose.yml root@IP:/opt/concord/docker-compose.yml.new
ssh root@IP 'cd /opt/concord && cp -p docker-compose.yml docker-compose.yml.bak-$(date +%Y%m%d-%H%M%S) &&
  mv docker-compose.yml.new docker-compose.yml && docker compose pull livekit &&
  docker compose up -d --no-deps livekit'
```

Volta: o `docker-compose.yml.bak-*` no lugar e o mesmo `up -d --no-deps livekit`.
Confira depois `/rtc/validate` = 401, `curl -s 127.0.0.1:6789/metrics | grep -c
^livekit_` > 0 e, nos logs (`docker logs concord-livekit`), o `nodeIP` igual ao
IP público e uma entrada com `mediaTrack published`.

As imagens têm versão fixa (`postgres:17.11`, `livekit/livekit-server:v1.13.11`).
Trocar a versão é uma mudança de infraestrutura como qualquer outra: entra no
próximo `--infra`. Comentários YAML no compose não contam, mas o texto dentro
do `LIVEKIT_CONFIG` (comentários inclusive) vira variável do container e conta.

**Página de download:** `site/` é uma página estática que lê
`/updates/latest.yml` (Windows) e `/updates/latest-linux.yml` (Linux) e aponta
cada botão para o artefato correspondente. A falha de um manifesto não bloqueia
o download da outra plataforma. O deploy guarda só a versão atual: o instalador, o
`.blockmap` e o `.sig` que os manifests citam; o resto é apagado. No Caddyfile, `salinha.bhrx.com.br` serve a
página e o `/updates/` direto do disco; `concord.bhrx.com.br` redireciona para
ele. Os dois estão atrás do proxy do Cloudflare (nuvem laranja).

**Documentação de desenvolvedores:** `site/dev/` (em `/dev`) é gerada e commitada; o deploy só copia. O texto
fica em `docs/dev/*.md`. Mudou o texto, um exemplo ou uma rota: `go run ./cmd openapi > ../site/dev/openapi.json`
(em `backend/`, só se a rota ou os campos mudaram) e `node scripts/dev-docs.mjs`. Dois testes reprovam o que
ficou velho, e `scripts/dev-exemplos.test.mjs` roda os exemplos contra um backend local (`TEST_DATABASE_URL`;
o de Python também pede `PYTHON_WEBSOCKETS`, um Python com o pacote `websockets`).

**App no navegador:** a mesma Salinha, sem instalar, em
`https://app-salinha.bhrx.com.br`. Usa as mesmas contas e o mesmo backend; o
navegador fala com o backend na mesma origem (API em `/api`, chat em `/ws`,
chamadas em `/rtc`, tudo por HTTPS/WSS). O `yarn build:web` (em `frontend/`)
gera `frontend/dist-web/` e o `scripts/deploy-vps.sh` envia para
`/opt/concord/web/` (o `--delete` só mexe nessa pasta; uploads e atualizações
ficam como estão).

> **Antes de mesclar a `develop` na `main`:** o DNS, o bloco do Caddy (passos 1
> e 2) e a variável `WEB_URL` do GitHub Actions (seção "Deploy automático")
> precisam estar prontos. O merge publica sozinho a página de download, que tem
> o botão "Usar no navegador" apontando para `https://app-salinha.bhrx.com.br`;
> sem o domínio no ar, o botão leva a um erro. Confira com
> `curl -sI https://app-salinha.bhrx.com.br/` antes do merge.

1. **DNS:** no Cloudflare, registro `A` `app-salinha` → IP da VPS, com o proxy
   **desligado** (nuvem cinza). Não ligue: o plano grátis do Cloudflare recusa
   pedido acima de 100 MB, e um anexo de 100 MB (o limite do chat, mais o
   cabeçalho do envio) passa disso; além disso o Caddy deixaria de ver o IP de
   quem conecta. Confira com `curl -sI https://app-salinha.bhrx.com.br/`: a
   resposta traz `server: Caddy` e nenhum `cf-ray`.
2. **Caddy:** o bloco `app-salinha.bhrx.com.br` está no
   [`deploy/Caddyfile`](../deploy/Caddyfile): `/rtc*` direto no LiveKit,
   `/api`, `/api/*` e `/ws` no backend, `/assets/*` com cache longo e o resto
   devolve o `index.html`. Aplique com `scripts/apply-caddyfile.sh` (seção
   "Caddyfile" acima). O `/updates/` não entra: só o app desktop se atualiza
   por ele.
3. **Publicar:** `cd frontend && yarn build:web`, depois
   `scripts/deploy-vps.sh root@IP` (o deploy automático já faz os dois).
4. **Conferir:** `curl -sI https://app-salinha.bhrx.com.br/friends` responde
   `200` com o index.html, e `curl -s -o /dev/null -w '%{http_code}'
   https://app-salinha.bhrx.com.br/api/users/me` responde `401`.

As chamadas no navegador usam as mesmas portas de mídia do LiveKit (UDP 7882 e
TCP 7881) que o app desktop. No navegador não há bandeja, iniciar com o
sistema, overlay de jogo nem atualização automática (a página nova chega ao
recarregar); o seletor de tela é o do navegador, e o som da tela depende dele
(no Chrome/Edge, marque "Compartilhar áudio"; o Firefox compartilha sem som).
As notificações precisam ser liberadas em **Configurações → Notificações →
Permitir notificações**.

**Migrar sem perder nada e sem mandar `.exe` novo:**
1. Pare o backend antigo.
2. Copie o banco: `pg_dump` no antigo → `psql` na VPS, e confira as contagens.
3. No PC antigo, repasse a porta do backend para a VPS:
   `docker run -d --restart unless-stopped --name concord-relay --network host alpine/socat TCP-LISTEN:<PORT>,fork,reuseaddr TCP:<IP-da-VPS>:8080`.
   Na VPS, um bloco `:8080 { reverse_proxy 127.0.0.1:8090 }` no Caddy recebe
   esse tráfego. Assim o endereço antigo (playit) continua funcionando.
   Enquanto o repasse existir, todo mundo que chega por ele aparece com o IP
   do PC antigo e divide o limite de 30 tentativas de login a cada 5 minutos
   por IP.
4. Publique uma versão nova com o `PUBLIC_URL` da VPS. Os apps antigos se
   atualizam pelo endereço antigo e passam a falar direto com a VPS.
5. Quando todos estiverem na versão nova, desligue o repasse, o playit e o
   bloco `:8080` (feito em 2026-10-31; veja "Portas abertas na VPS").

**Deploy automático (GitHub Actions):** o workflow `.github/workflows/deploy.yml`
roda a cada push/merge na `main`:
1. Roda os testes do backend, do app e do helper. Se algum falhar, para aqui.
2. Gera o instalador assinado com a próxima versão (uma acima da que já está
   publicada na VPS).
3. Gera o app web (`yarn build:web`) e publica o backend, a página de
   download, o app web e a atualização com `scripts/deploy-vps.sh`.
4. Confere que tudo subiu.

Para ligar, em **Settings → Secrets and variables → Actions**:
- **Secrets:**
  - `VPS_SSH_KEY`: uma chave SSH só para o deploy, autorizada na VPS;
  - `VPS_KNOWN_HOSTS`: saída de `ssh-keyscan <ip>`;
  - `RELEASE_KEY`: conteúdo do `backend/.release-key`;
  - `TECH_TEAM_USER_IDS` (opcional): ids de usuário, separados por vírgula e
    sem espaços, de quem move os cards das propostas, envia avisos e entra no
    painel do time (`/admin`). O deploy grava (ou troca)
    essa linha em `/opt/concord/.env` antes de reiniciar o backend. Vazio ou
    ausente, o `.env` da VPS fica como está. O `.env` da VPS continua sendo
    intocado para o resto;
  - `VOTACAO_NOME_ATE` (opcional, em **Variables**, não em Secrets): fim da
    votação do novo nome da Salinha, com fuso (ex.: `2026-12-15T23:59:00-03:00`).
    Com ela, o app mostra o modal da votação a todos; na hora, a votação fecha e
    o Salinha Bot manda o resultado na DM de cada id de `TECH_TEAM_USER_IDS`
    (uma vez só). O deploy grava a linha no `.env` da VPS; apagar a variável não
    apaga a linha (para desligar, tire a linha do `.env` da VPS);
  - `APOIO_ATE` (opcional, em **Variables**) e `ABACATEPAY_API_KEY` /
    `ABACATEPAY_WEBHOOK_SECRET` (opcionais, em **Secrets**): a campanha de apoio por Pix
    (ver "Campanha de apoio (Pix + Coração da Salinha)"). O deploy grava as três
    no `.env` da VPS, como a `VOTACAO_NOME_ATE`;
  - `CHANGELOG_TOKEN` (opcional): segredo com que o deploy publica as notas da
    versão em `PUT /api/changelog/<versão>` (gere com `openssl rand -hex 24`;
    só letras e números). O deploy grava a mesma linha no `.env` da VPS e o
    passo "Changelog" usa o secret. Sem ele a publicação fica desligada (o
    servidor responde 503) e a leitura do changelog segue funcionando.
  - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `NOWPAYMENTS_API_KEY` e
    `NOWPAYMENTS_IPN_SECRET` (opcionais): chaves dos créditos (seção
    [Créditos](#créditos-pix-cartão-e-cripto)). O deploy grava cada uma no
    `.env` da VPS quando vem preenchida; apagar o secret não apaga a linha.
  - `RIOT_API_KEY` (opcional): chave da API da Riot, que liga o resultado
    automático dos palpites no LoL (seção [Palpites e Riot](#palpites-e-riot)).
    O deploy grava a linha no `.env` da VPS quando vem preenchida.
  - `RIOT_TFT_API_KEY` (opcional): chave da Riot com acesso ao TFT, que liga
    o resultado automático no TFT (só junto da `RIOT_API_KEY`; mesma seção).
    O deploy grava a linha no `.env` da VPS quando vem preenchida.
  - `OPENDOTA_API_KEY` (opcional): chave do plano pago da OpenDota (palpites
    no Dota 2; sem ela, o plano grátis) e `FACEIT_API_KEY` (opcional): chave
    da FACEIT Data API, que liga o resultado automático no CS2 (mesma seção).
    O deploy grava cada uma no `.env` da VPS quando vem preenchida.
- **Variables:**
  - `OPENDOTA_LIGADO` (opcional): `1` liga o Dota 2 (que nasce desligado e não
    pede chave); `0` desliga. O deploy grava a linha no `.env` da VPS;
  - `DEPLOY_ENABLED=true`;
  - `VPS_HOST=root@<ip>`;
  - `PUBLIC_URL=https://<endereço>`;
  - `SITE_URL=https://<página de download>` (opcional; padrão `https://salinha.bhrx.com.br`);
  - `WEB_URL=https://app-salinha.bhrx.com.br` (opcional): confere o app web
    depois do deploy. Ligue só depois do DNS e do bloco do Caddy prontos.
  - `SERVER_FALLBACK_URLS` (opcional; padrão o `WEB_URL` ou
    `https://app-salinha.bhrx.com.br`): endereços alternativos do mesmo
    servidor embutidos no app desktop. Ao abrir, o app testa o `PUBLIC_URL` e
    os alternativos (`/healthz`) e usa o primeiro que responde; o resultado vai
    para `%APPDATA%\Concord\logs\conexao.log` e para o "Detalhes" do aviso
    de conexão. Existe porque o `*.sslip.io` não resolve (ou é bloqueado por
    antivírus/filtro de DNS) na rede de alguns usuários. O alternativo precisa
    servir `/api`, `/ws`, `/rtc*` e `/updates/*` (bloco `app-salinha` do
    [`deploy/Caddyfile`](../deploy/Caddyfile)).

Sem `DEPLOY_ENABLED`, o workflow só roda os testes.

**Backup:** um timer do systemd roda `pg_dump` todo dia e guarda 14 dias em
`/opt/concord/backups`. O backup diário é só do banco; a mídia do chat fica em
`/opt/concord/uploads` e não entra nele. Arquivos que a limpeza horária acha
sem mensagem vão para `/opt/concord/uploads/.trash` e só são apagados depois de
7 dias; com o banco sem nenhum anexo (banco novo ou restore pendente) a limpeza
não mexe nos arquivos. Restaure o banco antes de 7 dias para não perder mídia.

**Restaurar o banco de um backup:**
1. Pare o backend: `systemctl stop concord-server`.
2. Restaure o dump com `psql` no banco do Postgres.
3. Devolva a mídia que a limpeza tenha mandado para a lixeira enquanto o banco
   estava errado: `mv /opt/concord/uploads/.trash/* /opt/concord/uploads/`.
   É seguro: o que for órfão de verdade volta para a lixeira na próxima limpeza.
4. Suba o backend: `systemctl start concord-server`.

O dump leva a estrutura de todas as tabelas, mas não as linhas da telemetria
(`apm_*`, `live_samples`, `device_samples`, `*_metrics`): elas duram 14 dias, se
refazem sozinhas e eram quase todo o tamanho do banco (690 de 792 MB em
31/12/2026). Na primeira noite depois dessa mudança o arquivo encolhe para menos
da metade e a regra `backup_late` avisa uma vez.

### Ajustes da máquina (VPS)

Não vêm do deploy: rode uma vez em cada VPS nova, como root. Conferidos na de
Dallas em 31/12/2026, onde nenhum estava aplicado.

**Buffer de UDP** (o LiveKit perde pacotes de voz sem isso; o alerta é o
`udp_buffer`). O buffer é lido quando o LiveKit abre a porta: o reinício derruba
as chamadas por alguns segundos, então faça sem ninguém em call.
```bash
printf 'net.core.rmem_max=5000000\nnet.core.wmem_max=5000000\n' > /etc/sysctl.d/60-salinha-udp.conf
sysctl --system
docker restart concord-livekit
docker logs --since 1m concord-livekit 2>&1 | grep -i 'receive buffer'   # não pode aparecer nada
```

**Swap** (sem ele, faltou memória = o kernel mata um processo na hora):
```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
echo 'vm.swappiness=10' > /etc/sysctl.d/60-salinha-swap.conf && sysctl --system
free -m
```

**Postgres** (padrões pensados para disco girando e máquina só dele; tudo aqui
vale com o reload, sem reiniciar):
```bash
docker exec -i concord-postgres psql -U concord-user -d concord <<'SQL'
ALTER SYSTEM SET random_page_cost = 1.1;
ALTER SYSTEM SET effective_cache_size = '1500MB';
ALTER SYSTEM SET jit = off;
ALTER SYSTEM SET max_parallel_workers_per_gather = 0;
ALTER SYSTEM SET idle_in_transaction_session_timeout = '60s';
ALTER SYSTEM SET log_min_duration_statement = '1s';
SELECT pg_reload_conf();
SQL
```
`max_parallel_workers_per_gather = 0`: com 2 vCPUs divididas com a voz, uma
consulta do painel não pode ocupar as duas.

**Journal** (sem teto: 2,8 GB em 31/12/2026, com o endereço IP de cada pedido):
```bash
mkdir -p /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=1G\nMaxRetentionSec=14day\n' > /etc/systemd/journald.conf.d/salinha.conf
systemctl restart systemd-journald
```

### Métricas do LiveKit (observabilidade das lives)

O LIVEKIT_CONFIG liga o Prometheus do LiveKit (`prometheus.port`, padrão
`6789`, `LIVEKIT_PROMETHEUS_PORT` no `.env`). Ele escuta só nos
`bind_addresses` (127.0.0.1): nada abre para fora e o firewall não muda. O
backend lê esse `/metrics` e o `/proc` da VPS a cada minuto e grava uma linha
em `livekit_metrics` (banda, perda, NACK/PLI, RTT, jitter, nota de
qualidade, salas, participantes, tracks, CPU e memória do LiveKit e da
máquina), com 14 dias de retenção. Painel e consultas:
[OBSERVABILIDADE.md](OBSERVABILIDADE.md) ([ADR 0029](adr/0029-observabilidade-das-lives.md)).

**Aplicar na VPS (uma vez):** a linha nova do `LIVEKIT_CONFIG` muda o hash do
container, então o deploy normal **avisa e não recria** o LiveKit. Quando
ninguém estiver em chamada (recriar derruba todas as calls e lives):

```bash
scripts/deploy-vps.sh --infra root@IP
# conferir:
ssh root@IP 'curl -s 127.0.0.1:6789/metrics | grep -c ^livekit_'   # > 0
ssh root@IP 'ss -ltn | grep 6789'                                  # só 127.0.0.1
```

Até o `--infra`, o backend grava as linhas só com a CPU/memória da VPS
(`up = false`). Se a 6789 já estiver em uso na VPS, ponha outra em
`LIVEKIT_PROMETHEUS_PORT` no `/opt/concord/.env` (o backend e o compose leem
a mesma variável).

### Métricas da API e da VPS

O backend grava, a cada minuto, a saúde da API (`api_metrics`; rotas de 5 em 5
min em `api_route_metrics`) e da máquina (`host_metrics`; as maiores tabelas
de hora em hora em `db_table_sizes`), lendo só o `/proc` e o `statfs`: nada a
instalar e nenhuma porta nova. 14 dias de retenção. Painel e consultas:
[OBSERVABILIDADE.md](OBSERVABILIDADE.md#servidor-api-e-vps) ([ADR 0067](adr/0067-metricas-da-api-e-da-vps.md)).

Variáveis (opcionais, no `/opt/concord/.env`):

| Variável | Padrão | Para quê |
|---|---|---|
| `OBS_DISK_PATH` | `.` (a pasta de trabalho do serviço: `/opt/concord`) | pasta cujo disco é medido (espaço, inodes, leitura/escrita) |
| `OBS_BACKUP_DIR` | `backups` (= `/opt/concord/backups`) | idade e tamanho do backup mais novo; sem a pasta, fica nulo |

O CPU e a memória do Postgres saem dos processos `postgres` no `/proc` (os do
container aparecem para o host); se o `/proc` estiver montado com `hidepid`,
ficam nulos.

### Erros do app (pilha traduzida)

Nada a ligar: os erros do app e os panics do backend vão para o banco com a
migration 000212 ([OBSERVABILIDADE.md](OBSERVABILIDADE.md#erros-do-app)). Para a
pilha do renderer sair traduzida no painel, o deploy guarda os source maps do
build em `/opt/concord/sourcemaps/` (fora do que o Caddy serve; os de mais de
90 dias são apagados a cada deploy). Outra pasta: `SOURCEMAPS_DIR` no
`/opt/concord/.env` (vazia = sem tradução; a pilha aparece crua).

### Alertas no servidor dos devs

O backend avisa falhas e limites (backend fora, máquina congelada pelo
provedor, CPU/memória/disco/swap, LiveKit, banco e pool, API com erro ou lenta,
backup atrasado e outros serviços do systemd, coleta parada, voz sem conectar,
erros novos do app) em canais de texto de um servidor da própria Salinha, e
manda um resumo do dia anterior às 8h em `#resumo-diario`. Regras, limiares e como silenciar:
[OBSERVABILIDADE.md](OBSERVABILIDADE.md#alertas) ([ADR 0071](adr/0071-alertas-em-canais-do-servidor-dos-devs.md)).

| Variável (`/opt/concord/.env`) | Padrão | O quê |
|---|---|---|
| `ALERTS_SERVER_ID` | vazio (desligado) | id do servidor que recebe os alertas (o "Devs Salinha") |
| `ALERTS_MUTED` | vazio | ids de regras que não postam (ex.: `livekit_cpu,host_cpu`) |
| `APP_URL` | `http://localhost:5173` | base dos links do painel nas mensagens (`<APP_URL>/observabilidade/<aba>`) |
| `OBS_DISK_PATH` | `.` (a pasta do serviço, `/opt/concord`) | o disco que as regras `host_disk`/`host_inodes` olham (da coleta da VPS, ADR 0067) |
| `OBS_BACKUP_DIR` | `backups` | a pasta dos `concord-*.sql.gz` que a regra `backup_late` olha |

As regras da parte 2 (ADR 0071, emenda) não pedem variável nova: leem as
tabelas da coleta da VPS e da API (`host_metrics`, `api_metrics`) e dos erros
do app. A máquina congelada lê `/sys/class/rtc/rtc0/since_epoch` (legível por
qualquer usuário; o `concord-server.service` não esconde o `/sys`); com o
backend dentro de um contêiner sem esse arquivo, só o salto do relógio vale.
O deploy aplica a migration 000220 (`alert_daily_summaries`).

Ligado, o boot garante a categoria **Monitoramento** com `#alertas`, `#erros`,
`#qualidade` e `#resumo-diario` (canais de sistema: não dá para apagar pelo
app; os que já existem são reaproveitados, mesmo renomeados ou movidos). As
mensagens saem como **Salinha Bot**; o crítico pinga `@all` (push para todos
do servidor). Quem hospeda a própria Salinha deixa vazio.

**Falha de serviço do systemd**: o modelo
[`deploy/concord-alerta@.service`](../deploy/concord-alerta@.service) chama
`POST /internal/alerts/unit-failed` em `127.0.0.1:8090`, e cada unidade tem
`OnFailure=concord-alerta@%n.service`. A rota só atende a própria máquina
(recusa quem não vem de 127.0.0.1 e todo pedido com `X-Forwarded-For`, que o
Caddy sempre põe) e o [`deploy/Caddyfile`](../deploy/Caddyfile) responde 404
em `/internal/*`. Com `ALERTS_SERVER_ID` no `.env` da VPS, o `scripts/deploy-vps.sh` instala o
modelo e um complemento `<unidade>.d/alerta.conf` com o `OnFailure` em cada
`concord-*`/`salinha-*`.service da VPS (menos o `concord-server`, que avisa ao
voltar), sem tocar nos arquivos delas; o `concord-ytdlp-update.service` que ele gera já nasce com o
`OnFailure`, e os arquivos de `deploy/` (`concord-backup.service`,
`salinha-firewall.service`) também trazem a linha, para instalações novas.

**Ligar na VPS (uma vez):**

1. No app, copie o id do servidor "Devs Salinha" (o mesmo da URL
   `/servers/<id>/...`).
2. `ssh root@IP` e acrescente ao `/opt/concord/.env`:
   `ALERTS_SERVER_ID=<id>` (e `APP_URL=https://app-salinha.bhrx.com.br`, se
   ainda não estiver lá).
3. Faça o deploy desta versão (`scripts/deploy-vps.sh root@IP` ou o merge na
   `main`): ele aplica as migrations 000215/000216 (e a 000220, do resumo diário), instala o
   `concord-alerta@.service` e os complementos `alerta.conf`, e reinicia o
   backend, que cria os canais e posta "Backend no ar, versão …" em `#alertas`.
4. Caddy, quando ninguém estiver em chamada:
   `scripts/apply-caddyfile.sh root@IP deploy/Caddyfile` (o bloco novo de
   `/internal/*`). Até lá a rota já recusa quem vem de fora pelo
   `X-Forwarded-For`; o Caddy é a segunda trava.
5. Conferir:

```bash
ssh root@IP 'systemctl cat concord-backup.service | grep OnFailure'     # concord-alerta@%n.service
ssh root@IP 'systemctl start concord-alerta@teste.service'              # "Aviso: o serviço teste falhou..." em #alertas
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://app-salinha.bhrx.com.br/internal/alerts/unit-failed   # 405: cai no app web, não no backend
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://107-174-233-166.sslip.io/internal/alerts/unit-failed       # 404 (de fora)
```

Desligar: apague `ALERTS_SERVER_ID` e reinicie o backend. Os canais ficam (são
de sistema); para tirá-los, `UPDATE channels SET is_system = false,
system_kind = NULL WHERE system_kind LIKE 'alert_%';` e apague pelo app.

### Comunicado do Salinha Bot (DM para todas as contas)

Para o recado que precisa de notificação e que a pessoa vai querer achar depois
(endereços, instruções): o Salinha Bot manda o texto na DM de cada conta, em
tempo real e com push, como os outros avisos dele
([ADR 0096](adr/0096-comunicado-pela-dm-do-salinha-bot.md)). O cartão em
destaque dentro do app são os avisos (Área do time → Painel do time → Avisos, ADR 0093); os dois
podem ir juntos.

**Caminho principal: o painel do time** (`/admin`, aba Comunicados,
[ADR 0098](adr/0098-comunicados-e-apoio-no-painel-do-time.md)). Só quem está
em `TECH_TEAM_USER_IDS` vê e usa. Escreva o texto, toque em **Mandar só para
mim** e confira na sua DM com o Salinha Bot; só então o botão de enviar
libera. Para todas as contas, a confirmação pede para digitar o número de
contas. A aba mostra o andamento, o resultado (com o botão de repetir só com
quem ficou sem receber) e o histórico, que também traz os envios feitos pela
VPS. O mesmo texto para todas as contas há menos de 10 minutos pede uma
confirmação a mais. Não precisa de variável nova.

**Plano B: pela VPS**, quando o painel não estiver acessível. O envio entra no
mesmo histórico (autor "VPS"), mas sem as travas do painel.

**Ligar (uma vez):** acrescente `COMUNICADO_TOKEN=<segredo>` ao
`/opt/concord/.env` (gere com `openssl rand -hex 32`; com menos de 32
caracteres a rota fica desligada e o log avisa) e reinicie o backend. Sem a
variável a rota não existe (404).

**Enviar**, de dentro da VPS. A rota recusa quem não vem de 127.0.0.1, todo
pedido que passou pelo Caddy e quem não manda o token; o
[`deploy/Caddyfile`](../deploy/Caddyfile) ainda responde 404 em `/internal/*`.

```bash
ssh root@IP
# Só o token (o .env não é um script de shell: não use `source` nele).
TOKEN=$(sed -n 's/^COMUNICADO_TOKEN=//p' /opt/concord/.env)
# Primeiro só para você, para ver como fica. O seu id:
#   SELECT id FROM users WHERE lower(username) = lower('seu-nome');
curl -s -X POST http://127.0.0.1:8090/internal/comunicados \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  --data-binary @- <<'JSON'
{"text": "Texto do recado.\nSegunda linha.", "to": ["<seu-id>"]}
JSON
# Aprovado: o mesmo pedido com "all": true no lugar de "to".
```

- `text`: até 4000 letras, como uma mensagem do chat.
- `to` (lista de ids) **ou** `"all": true`. Nos dois casos só recebe conta
  ativa: bots, visitantes e contas desativadas ficam de fora, e um id assim em
  `to` recusa o pedido inteiro (400). `to` e `all` juntos, ou nenhum, também é
  400: nada sai por engano.
- Resposta: `{"sent": 143, "failed": []}`. A falha de uma conta não para as
  outras; para repetir só com quem faltou, mande de novo com `to` = a lista de
  `failed`. **Repetir com `all` manda duas vezes para todo mundo** (pela VPS
  não há a trava do repetido).
- Um envio por vez: enquanto um está em andamento, outro pedido recebe 409. O
  envio não depende da conexão de quem chamou: se o `curl` cair no meio, o
  resto recebe e o resumo fica no log
  (`journalctl -u concord-server | grep comunicado`). Espere esse resumo antes
  de mandar de novo.
- **Não faça deploy durante o envio.** Se o backend for reiniciado no meio, o
  envio para e quem ficou sem receber volta em `failed` e vai para o log, com
  os ids. Se o processo morrer sem aviso (falta de memória, queda da máquina),
  confira quem recebeu antes de repetir (o histórico do painel mostra a linha
  "Sem resultado" nesse caso):
  `SELECT count(*) FROM messages WHERE author_id = '53414c49-4e48-4100-8000-000000000002' AND created_at > now() - interval '1 hour' AND content LIKE 'Começo do texto%';`
- O texto precisa de aprovação humana antes, como todo texto que as pessoas
  leem.

## Nomes de usuário sem diferenciar caixa

O login aceita e-mail ou nome de usuário sem diferenciar maiúsculas de
minúsculas, e o cadastro recusa (409) um nome ou e-mail que já exista com
outra caixa. A migration 000025 cria um índice **único** em `lower(username)`
quando o banco não tem usernames que só diferem na caixa; se tiver, cria um
índice comum e não falha. Nesse caso o backend avisa no boot com uma linha
`WARNING: N grupo(s) de usernames ...` (só contagens, sem nomes).

**Antes do deploy**, rode no Postgres de produção:
```sql
SELECT lower(username), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
SELECT lower(email), count(*) FROM users GROUP BY 1 HAVING count(*) > 1;
```
Sem linhas na primeira query, a migration cria o índice único. Com linhas,
combine com os donos qual conta muda de nome (`UPDATE users SET username = ...
WHERE id = ...`) e depois crie o índice à mão:
```sql
CREATE UNIQUE INDEX users_username_lower_key ON users (lower(username));
DROP INDEX IF EXISTS idx_users_username_lower;
```
Enquanto isso, essas contas só entram digitando o nome com a caixa exata (ou
pelo e-mail).

Se o boot logar `ERROR: faltam os índices do login ...`, a 000025 foi pulada
(o runner guarda só a maior versão aplicada, então uma migration de número
maior aplicada antes dela faz a 000025 nunca rodar). Ela é idempotente: rode
`psql "$DATABASE_URL" -f /opt/concord/migrations/000025_add_login_lower_indexes.up.sql`
e reinicie o backend.

## Painel do time (`/admin`)

O dia a dia do time fica no app, em `/admin` (card "Painel do time" na **Área do
time**, o botão da chave inglesa no trilho, abaixo de Melhorias, que também tem as
Denúncias e a Observabilidade; só para quem está em `TECH_TEAM_USER_IDS`;
[ADR 0097](adr/0097-painel-do-time-em-admin.md)).
Quem não está na lista recebe 404 em todo `/api/admin/...` e não vê link nenhum.
Abas:

- **Visão geral**: contas (total, novas em 24 h e 7 dias, e-mail por confirmar,
  suspensas), online agora, em chamada agora, servidores, mensagens nas últimas
  24 h (só a contagem), versão do backend no ar e atalhos para as outras
  ferramentas do time. Os números do banco ficam 30 s em cache.
- **Usuários**: busca por nome, @, e-mail ou id; detalhe da conta (o único lugar
  com o e-mail); ações com confirmação: confirmar o e-mail, encerrar as sessões,
  suspender e reativar, dar e tirar o badge Fundador, resetar a senha. Ninguém
  age sobre bot, e encerrar sessões, suspender, tirar o Fundador e resetar a
  senha não valem na própria conta.
  **Resetar senha** ([ADR 0109](adr/0109-reset-de-senha-pelo-painel-com-senha-provisoria-fixa.md)):
  a senha da conta vira a provisória `salinha@2026` e a pessoa sai de todos os
  aparelhos. Não vale para conta do time (use o "esqueci a senha"). A senha é a
  mesma para todos e está no código aberto: passe para a pessoa e peça para
  trocar na hora, em Configurações → Minha conta; até ela trocar, quem souber
  o nome de usuário entra na conta.
  **Tornar moderador global** ([ADR 0160](adr/0160-moderador-global.md)): a
  pessoa ganha **Moderar conta** no cartão de perfil e no menu de contexto e
  passa a suspender (10 min a 30 dias), banir e reativar contas da Salinha
  inteira. Ela não entra no painel e não age sobre o time, outro moderador nem
  punição aplicada pelo time. O time vê o mesmo botão e, por ele, também dá e
  tira o papel. Vale na hora, sem reiniciar o backend.
- **Servidores**: busca e detalhe (canais, membros, convites), só leitura.
- **Auditoria**: tudo que o time fez pelo painel (tabela `admin_audit_log`,
  migration 000251), com filtro por pessoa e por ação. O painel não apaga nem
  edita a auditoria.

**Suspensão:** grava `users.suspended_at` (migration 000252) e encerra as
sessões na hora. Enquanto suspensa, o login responde "conta suspensa" (403,
depois da senha certa) e nenhum token da conta vale. O motivo da
suspensão feita pelo painel fica só na auditoria. Plano B (sem o painel; os tokens antigos caem em até 1 minuto e o
WebSocket aberto só cai quando a pessoa reconectar):
```sql
UPDATE users SET suspended_at = NOW(), token_version = token_version + 1 WHERE lower(username) = lower('fulano');
DELETE FROM refresh_tokens WHERE user_id = (SELECT id FROM users WHERE lower(username) = lower('fulano'));
DELETE FROM push_tokens WHERE user_id = (SELECT id FROM users WHERE lower(username) = lower('fulano'));
-- reativar:
UPDATE users SET suspended_at = NULL WHERE lower(username) = lower('fulano');
UPDATE account_punishments SET lifted_at = NOW() WHERE lifted_at IS NULL AND user_id = (SELECT id FROM users WHERE lower(username) = lower('fulano'));
```

**Pela denúncia** ([ADR 0132](adr/0132-aviso-e-punicao-pela-denuncia.md)): em Time →
Denúncias dá para avisar a pessoa (DM do Salinha Bot, com prazo para ela se
explicar), tirar itens do perfil, suspender com prazo e banir. Usa a mesma trava
`suspended_at`; o motivo, o prazo e o destino dos servidores ficam em
`account_punishments` e aparecem no login. A suspensão com prazo volta sozinha em
até 1 minuto. O banimento manda um e-mail (o SMTP da confirmação de e-mail), só
para endereço confirmado. "Reativar" no painel também encerra a punição. Na denúncia
de servidor ([ADR 0147](adr/0147-denuncia-de-servidor.md)) avisar, suspender e banir
valem para o dono dele, e não há o que tirar do perfil.

Limites da suspensão: quem já estava numa chamada com um app modificado pode
continuar na sala de voz até o token do LiveKit vencer (até 6 h; o app normal sai
sozinho quando a sessão cai), e os links de mídia já emitidos valem até 1 h. E
**voltar o backend para uma versão anterior à 000252 reativa as contas
suspensas** (o backend antigo ignora `suspended_at`): depois de um rollback,
confira `SELECT username FROM users WHERE suspended_at IS NOT NULL`.

## Liberar conta sem e-mail confirmado

No painel do time: **Usuários** → a conta → **Confirmar e-mail**. Plano B, na
VPS (`psql "$DATABASE_URL" -c "..."`):
```sql
UPDATE users SET email_verified_at = NOW() WHERE lower(username) = lower('fulano') AND email_verified_at IS NULL;
```

## Badge Fundador (devs)

O badge mítico **Fundador** é só dos devs. Quem ganha fica na
tabela `dev_badge_users` (migration 000057), que começa vazia: não há id de
usuário no código. Estar na tabela também abre o `/observabilidade`. O badge
aparece no próximo carregamento dos badges da pessoa (abrir o perfil ou até 5
minutos online), com o aviso de badge novo.

No painel do time: **Usuários** → a conta → **Dar Fundador** / **Tirar
Fundador** (tirar apaga também a data de quando foi ganho). O SQL abaixo é o
plano B.

Conceder (troque os nomes; a comparação ignora maiúsculas e rodar de novo não
duplica):
```sql
INSERT INTO dev_badge_users (user_id)
SELECT id FROM users WHERE lower(username) IN ('fulano', 'ciclano')
ON CONFLICT DO NOTHING;
```

Conferir quem tem:
```sql
SELECT u.username, d.granted_at FROM dev_badge_users d JOIN users u ON u.id = d.user_id;
```

Tirar (o badge some na hora, mesmo já gravado; a segunda linha apaga também a
data de quando foi ganho, para começar do zero se voltar):
```sql
DELETE FROM dev_badge_users WHERE user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
DELETE FROM user_badges WHERE category = 'criador' AND user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
```

Na VPS: `psql "$DATABASE_URL" -c "..."` com o SQL acima.

## Badge Top 10 do Nível 100

O badge mítico **Top 10 do Nível 100** é automático: os 10 primeiros a chegar
no nível 100 ganham, na ordem de chegada, gravada em `badge_top10`
(migration 000069). A vaga é dada quando os badges da pessoa são avaliados
(a cada minuto em call, ao abrir o perfil ou a cada 5 minutos online), com
uma trava por transação: dois chegando juntos entram um depois do outro, e a
tabela não aceita mais de 10. Quem já estava no nível 100 no deploy entrou
pela data do tier Imortal do badge Nível (empate: mais XP, depois conta mais
antiga). Conta apagada não devolve a vaga.

Conferir a fila:
```sql
SELECT t.posicao, u.username, t.reached_at FROM badge_top10 t LEFT JOIN users u ON u.id = t.user_id ORDER BY t.posicao;
```

## Badge Caçador de bugs

O badge **Caçador de bugs** é concedido à mão pelo time, na tabela
`bug_hunters` (migration 000068), que guarda quantos bugs cada pessoa
reportou. Os tiers vão por quantidade: Olho Vivo (1), Detetive (3),
Exterminador (10) e Lenda do QA (25). Sem linha (ou com 0 bugs) o badge nem
aparece. Ele chega no próximo carregamento dos badges da pessoa (abrir o
perfil ou até 5 minutos online), com o aviso de badge novo.

Conceder ou somar bugs (troque o nome e a quantidade; a comparação ignora
maiúsculas; quem ainda não tinha entra com essa quantidade, quem já tinha
soma):
```sql
INSERT INTO bug_hunters (user_id, bugs)
SELECT id, 1 FROM users WHERE lower(username) = lower('fulano')
ON CONFLICT (user_id) DO UPDATE SET bugs = bug_hunters.bugs + EXCLUDED.bugs, updated_at = NOW();
```

Conferir quem tem:
```sql
SELECT u.username, h.bugs, h.updated_at FROM bug_hunters h JOIN users u ON u.id = h.user_id ORDER BY h.bugs DESC;
```

Corrigir para um número exato (tier já conquistado não se perde):
```sql
UPDATE bug_hunters SET bugs = 5, updated_at = NOW() WHERE user_id = (SELECT id FROM users WHERE lower(username) = lower('fulano'));
```

Tirar (o badge some na hora; a segunda linha apaga também as datas dos tiers):
```sql
DELETE FROM bug_hunters WHERE user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
DELETE FROM user_badges WHERE category = 'bugs' AND user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
```

Na VPS: `psql "$DATABASE_URL" -c "..."` com o SQL acima.

## Badge Padrinho do Nome (votação do nome)

O badge lendário **Padrinho do Nome** é de quem sugeriu o nome que venceu a
votação do novo nome (`VOTACAO_NOME_ATE`, `internal/namevote`). Quem ganha fica
na tabela `badge_batismo` (migration 000227). Quando a votação fecha, o
backend concede sozinho, uma vez só, se **um único** nome ficou no topo (com
pelo menos 1 voto), e a DM do Salinha Bot ao time diz quem ganhou. Se a
pessoa estiver online, recebe na hora o aviso de badge novo; se não, o badge
já está no perfil quando ela voltar.

Se a DM do resultado não chegou (o backend caiu ou o banco falhou bem na hora
de fechar), a concessão pode não ter rodado: confira `badge_batismo` (SQL
abaixo) e conceda à mão. Mudar `VOTACAO_NOME_ATE` depois de a votação fechar
faz ela fechar de novo e dar o badge ao vencedor da nova contagem também:
tire de quem não deve ter.

No empate (ou sem votos) ninguém ganha sozinho: a votação é consultiva, e o
time concede à mão depois de decidir o nome. O mesmo vale se o time escolher
um nome diferente do mais votado: tire de quem ganhou e conceda a quem
sugeriu o escolhido. O badge aparece no próximo carregamento dos badges da
pessoa (abrir o perfil ou até 5 minutos online), com o aviso de badge novo.

Ver quem sugeriu cada nome, do mais votado para o menos:
```sql
SELECT s.name, u.username, COUNT(v.user_id) AS votos
FROM name_vote_suggestions s JOIN users u ON u.id = s.author_id
LEFT JOIN name_vote_votes v ON v.suggestion_id = s.id
GROUP BY s.id, u.username ORDER BY votos DESC, s.name;
```

Conceder (troque o nome; a comparação ignora maiúsculas e rodar de novo não
duplica):
```sql
INSERT INTO badge_batismo (user_id)
SELECT id FROM users WHERE lower(username) = lower('fulano')
ON CONFLICT DO NOTHING;
```

Conferir quem tem:
```sql
SELECT u.username, b.granted_at FROM badge_batismo b JOIN users u ON u.id = b.user_id;
```

Tirar (o badge some na hora, mesmo já gravado; a segunda linha apaga também a
data de quando foi ganho):
```sql
DELETE FROM badge_batismo WHERE user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
DELETE FROM user_badges WHERE category = 'batismo' AND user_id IN (SELECT id FROM users WHERE lower(username) IN ('fulano'));
```

Na VPS: `psql "$DATABASE_URL" -c "..."` com o SQL acima.

## Presentes de Natal (badge e bônus do dia 25)

Com o tema de Natal ligado, o app pede ao backend cada leva de presentes
(`internal/natal`): o servidor sorteia (1 a 3 presentes, cada um raro com 8%;
em 1,5% das levas vem o Papai Noel dourado com um presente dourado) e soma o
que foi pego no badge **Presentes de Natal**: comum 1 ponto, raro 3, dourado
10, na coluna `user_badge_stats.gifts_caught` (migration 000263). O
desbloqueio sai pelo aviso de badge novo, como o DJ e o Barulhento.

- **Temporada:** de 01/12/2026 00:00 a 05/01/2027 23:59, horário de Brasília
  (`internal/natal/season.go`). Fora dela a leva e o pegar respondem 409 e
  nada conta; o badge fica para sempre.
- **Anti-farm:** só pessoa com conta (nem bot, nem visitante);
  uma leva por conta a cada 110 s; cada presente vale uma vez, até 60 s depois
  da leva. Os presentes pendentes ficam na memória do backend: reiniciar perde
  no máximo a leva em andamento.
- **Bônus do dia 25/12 (Brasília):** quem chegou ao último nível (1000 pontos)
  ganha +1x somado ao evento de XP nas salas de voz (Feriado Especial de 3x
  vira 4x, ainda multiplicado pelo buff da call). Fora do dia, o XP nem
  consulta o banco por isso.

Ver o placar:
```sql
SELECT u.username, b.gifts_caught FROM user_badge_stats b JOIN users u ON u.id = b.user_id
WHERE b.gifts_caught > 0 ORDER BY b.gifts_caught DESC LIMIT 20;
```

## Campanha de apoio (Pix + Coração da Salinha)

Quem apoia a Salinha por Pix entra num ranking (só nomes e posições, nunca
valores) e, quando a campanha fecha, os 10 primeiros ganham a badge mítica
**Coração da Salinha** (`internal/apoio`, `internal/badge` categoria
`coracao`, [ADR 0078](adr/0078-pagamento-pix-abacatepay.md)). O Pix é gerado
pela AbacatePay (API v2, checkout transparente) e confirmado sozinho
(webhook + consulta na API).

**Ligar:**

1. Conta na AbacatePay. Para sair do modo teste ("Ir para produção") ela pede
   CNPJ (MEI serve) e um site com termos, privacidade e o CNPJ no rodapé.
2. Em **Integração → Chaves de API** (modo produção), crie uma chave com escopo
   **Personalizado**: só `TRANSPARENT:CREATE` e `TRANSPARENT:READ`. Ela vai no
   Secret `ABACATEPAY_API_KEY`.
3. Em **Integração → Webhooks** (modo produção, versão v2): endpoint
   `https://<servidor>/api/apoio/webhook/abacatepay`, eventos
   `transparent.completed`, `transparent.refunded`, `transparent.disputed` e
   `transparent.lost`, e um segredo de 32+ caracteres (`openssl rand -hex 24`),
   que vai no Secret `ABACATEPAY_WEBHOOK_SECRET`. Webhook não se edita: para
   trocar, apague e crie outro.
4. Defina a Variable `APOIO_ATE` (ex.: `2026-12-31T23:59:00-03:00`) e faça o
   deploy. O ícone dourado aparece na barra lateral do app até essa hora.

Sem `ABACATEPAY_API_KEY` a campanha aparece mas não aceita doação; sem
`ABACATEPAY_WEBHOOK_SECRET` o webhook responde 503 (a confirmação ainda
acontece quando a pessoa reabre o Pix, mas não sozinha). Adiar `APOIO_ATE`
não zera as somas (a campanha tem chave fixa, `coracao-2026`). O fechamento
roda uma vez (tabela `apoio_campanhas`) e espera conferir os Pix pendentes:
grava o top 10 em `badge_coracao`, o Salinha Bot avisa cada apoiador e manda
o resumo com valores para `TECH_TEAM_USER_IDS`. Pix em disputa (MED) sai do
ranking e volta se a disputa for derrubada; estorno ou disputa depois do
fechamento recalcula o top 10 (quem saiu perde a badge, quem entrou ganha, e
os dois recebem DM).

**Ver os apoiadores**: no painel do time (`/admin`, aba Apoio, ADR 0098), com
nome, valor somado, quantidade de Pix, data e posição, o total arrecadado e
quem pediu para ficar oculto no top 10 (marcado; só o time vê). Só leitura.

**Conferir o ranking direto no banco** (plano B, no Postgres da VPS):

```sql
SELECT u.username, SUM(d.valor_centavos) / 100.0 AS reais, COUNT(*) AS pix
FROM apoio_doacoes d JOIN users u ON u.id = d.user_id
WHERE d.campanha = 'coracao-2026' AND d.status = 'approved'
GROUP BY u.username ORDER BY reais DESC;

SELECT c.posicao, u.username FROM badge_coracao c JOIN users u ON u.id = c.user_id
WHERE c.campanha = 'coracao-2026' ORDER BY c.posicao;
```

## Créditos (Pix, cartão e cripto)

Os **pontos** de cada pessoa (`internal/creditos`, ADR 0079, 0080, 0085,
0086 e 0088): um saldo só, comprado por Pix dentro do app, por cartão na página do
Stripe e por cripto na NOWPayments, a **R$ 1 = 1 ponto**, e usado nos
palpites. "Créditos" é o nome do módulo e das tabelas: o razão
(`creditos_lancamentos`) e o saldo (`creditos_saldos`) continuam em centavos
(1 ponto = 100 centavos) e são a única fonte da verdade; o app mostra tudo em
pontos. A compra é em pontos inteiros: `POST /api/creditos/recargas` só aceita
`amount_cents` múltiplo de 100, de 500 a 100000 (senão `400 invalid_amount`);
os botões são 10, 25, 50 e 100 pontos. Só a cripto que chega a menos deixa
fração no saldo.
Cada provedor liga com a chave dele no `.env` (em produção, pelos secrets de
mesmo nome, que o deploy grava no `.env` da VPS). Sem nenhuma chave a recarga
fica desligada e a seção só aparece para quem já tem saldo ou extrato. As
páginas de volta do pagamento usam `APP_URL` (em produção, pela variable do
GitHub de mesmo nome, que o deploy grava no `.env` da VPS; ex.:
`https://app-salinha.bhrx.com.br`).

**Presente**: "Enviar presente" tem duas formas. **Comprar pontos para um
amigo**: a pessoa escolhe o amigo, a quantidade (de 5 a 1.000 pontos,
inteiros) e uma mensagem opcional (até 80 caracteres) e paga
(`POST /api/creditos/recargas` com `gift_to` e `message`; lançamento
`presente` em quem ganhou). **Usar meus pontos** (ADR 0088): manda do próprio
saldo, sem desfazer, `POST /api/creditos/transferencias` com
`{"to_user_id", "amount_cents", "message", "key"}` (pontos inteiros, a partir
de 1 ponto; `key` é gerada pelo app e a mesma chave com os mesmos valores
devolve o resultado da primeira vez, sem mover de novo). Só entre amigos
(amizade aceita), as duas contas reais e quem recebe dentro da prévia. No
razão vira `transferencia_enviada` em quem envia e `transferencia_recebida` em
quem recebe (chaves `transferencia:<quem envia>:<key>:out` e `:in`).

**Qualquer ponto do saldo pode ser enviado**: comprado, recebido de presente
ou por transferência, ganho num palpite ou creditado por `ajuste` (os pontos
iniciais do time e o saldo antigo dos palpites migrado). O limite é o saldo,
em pontos inteiros (a fração da cripto que chegou a menos fica).

O envio trava a linha de saldo das duas pessoas (sempre a de menor id
primeiro, a mesma ordem dos pagamentos de um palpite) e, com elas travadas,
confere se o saldo de quem envia cobre o valor: dois envios ao mesmo tempo,
ou um envio junto com um pagamento ou uma aposta da mesma pessoa, não passam
do saldo. Acima do saldo responde `409 insufficient`. Estorno ou disputa de
uma compra depois de enviar os pontos dela deixa o saldo de quem enviou
negativo; o envio não se desfaz. `GET /api/creditos` traz
`transfer_min_cents` (100) para os apps instalados.

Quem ganha vê a janela "Você ganhou um presente!" na hora (evento
`creditos:presente` na sala `user:`) ou na próxima vez que abre o app:
`GET /api/creditos/presentes/novos` lista os presentes recebidos ainda não
vistos e `POST /api/creditos/presentes/vistos` (`{"ids": [...]}`) os marca
como vistos ao fechar a janela, em todos os aparelhos. O "visto" fica em
`creditos_presentes_vistos` (uma linha por lançamento; o razão continua só de
inserção). Estorno ou disputa depois não viram aviso.

**Prévia do time (`PREVIA_DO_TIME`)**: para publicar a compra de pontos só
para o time, ponha `creditos` em `PREVIA_DO_TIME` (lista separada por vírgula, sem
espaço, ex.: `creditos,palpites`). Em produção é uma **variable** do GitHub
(Settings → Secrets and variables → Actions → Variables), que o deploy grava
no `.env` da VPS. Com `creditos` na lista, só os ids de `TECH_TEAM_USER_IDS`
veem e usam os créditos; para o resto é como se não existissem
(`GET /api/creditos` responde `enabled:false`, sem saldo nem extrato;
`GET /api/creditos/presentes/novos`, lista vazia; as outras rotas, 404
`disabled`; presente para quem está fora, do saldo ou comprado, responde
`recipient_not_eligible`; o evento `creditos:presente` não chega a quem está
fora). Os palpites têm a prévia deles (`palpites`, abaixo): o saldo é o mesmo,
mas cada recurso só aparece para quem está na prévia dele. Os webhooks seguem públicos e acertam os
pagamentos do time. **Tirar `creditos` da lista abre os créditos para todo
mundo** no próximo reinício. Variable vazia não apaga a linha do `.env` da
VPS: para tirar o último nome, use `PREVIA_DO_TIME=nenhum`. Nome desconhecido
é ignorado, com uma linha no log do boot (`[previa]`).

**Pagamentos pendentes**: a seção de créditos lista as recargas esperando
pagamento (`pending` em `GET /api/creditos`), com **Continuar** (reabre a
espera como estava: o QR do Pix, o endereço da cripto ou a página do cartão) e
**Cancelar**. `POST /api/creditos/recargas/:id/cancelar` cancela a própria
recarga pendente: no Stripe, expira a sessão do Checkout ou cancela o
PaymentIntent do Pix; na NOWPayments (que não cancela pela API), só fecha do
nosso lado. A recarga vira `expired` com motivo `canceled`, sai da lista e
deixa de contar no limite de 3 pendentes. Repetir é seguro, só o dono cancela
e o que já foi pago nunca é cancelado (se o dinheiro chegar depois, entra pela
regra do pagamento atrasado). Se o Stripe recusar o cancelamento e a cobrança
ainda estiver aberta (fora do ar), nada muda e a pessoa tenta de novo. A
cripto que chegou a menos nos últimos 7 dias aparece na mesma área com o aviso
de pagamento incompleto (`partial` em `GET /api/creditos`).

**Stripe (Pix e cartão)**

O **Pix** fica dentro do app (ADR 0085): o servidor cria e confirma um
PaymentIntent (vence 30 minutos depois), baixa a imagem do QR uma vez e a
entrega ao app junto com o "copia e cola", o prazo e o link da página de
instruções do Stripe (coluna `pix` de `creditos_recargas`, migration 000236).
Nenhum dado de quem paga vai ao Stripe. O **cartão** abre a página do
Checkout, só com cartão. O app antigo (pedido sem `method`) continua na
página com Pix e cartão.

1. Ative a conta no painel do Stripe (dados do negócio e conta bancária). Até
   lá, tudo roda em modo teste (`sk_test_...`).
2. Em **Configurações → Pagamentos → Formas de pagamento**, ligue **Pix** e
   **Cartão**.
3. Em **Desenvolvedores → Webhooks**, crie o endpoint
   `https://<servidor>/api/creditos/webhook/stripe` com estes catorze eventos:
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`,
   `payment_intent.succeeded`, `payment_intent.payment_failed`,
   `payment_intent.canceled`,
   `charge.refunded`, `refund.updated`, `refund.failed`,
   `charge.dispute.created`, `charge.dispute.funds_withdrawn`,
   `charge.dispute.funds_reinstated` e `charge.dispute.closed`. Endpoint que
   já existe: acrescente os três `payment_intent.*` (sem eles, o Pix no app só
   é confirmado pela consulta da janela e pela reconferência).
4. Copie a chave secreta para `STRIPE_SECRET_KEY` e o segredo do endpoint
   (`whsec_...`) para `STRIPE_WEBHOOK_SECRET`.

Sem o webhook (em desenvolvimento, sem URL pública), o app confirma sozinho:
a janela consulta a recarga a cada 5 s e o servidor reconfere no Stripe. O
reembolso é feito por uma pessoa no painel do Stripe; o saldo se ajusta
sozinho quando o estorno conclui.

Em produção o webhook é **obrigatório** para estornos e disputas: é ele que
faz o estorno ou a contestação chegar ao saldo na hora. Sem ele (ou se um
aviso se perder), só a varredura das recargas pagas pega a mudança: cada
recarga paga nos últimos 120 dias é reconferida no máximo uma vez por dia
(até 20 por minuto). A varredura é só a rede de segurança, não substitui o
webhook.

**NOWPayments (cripto)**

1. Em **Settings → Payments → API keys**, gere a chave e ponha em
   `NOWPAYMENTS_API_KEY`.
2. Em **Settings → Payments → Instant payment notifications**, gere o segredo
   (`NOWPAYMENTS_IPN_SECRET`) e ponha a URL do aviso
   `https://<servidor>/api/creditos/webhook/nowpayments`.
3. Em **Settings → Payout wallets**, deixe a moeda de saldo em **USDT BSC**: os
   mínimos por moeda caem bastante (com USDT Tron ficam entre R$ 55 e R$ 80).
4. `NOWPAYMENTS_BASE_URL` só para o sandbox
   (`https://api-sandbox.nowpayments.io/v1`).

**Pagamento parcial** (`partially_paid`, em geral a carteira descontou a taxa
de rede do valor enviado): entra sozinho o proporcional ao que chegou,
`floor(valor da recarga em centavos × actually_paid ÷ pay_amount)`, nunca
mais que o valor. A recarga fica `paid` com o motivo `partial`, o creditado
fica em `creditos_recargas.creditado_centavos`, o extrato diz "Compra por
cripto (parcial)" e o app mostra quanto entrou de quanto (o saldo fica com
fração, por exemplo 3,33 pontos). O log mostra
`[creditos] pagamento parcial <id> da recarga <id>: chegou X de Y`.

- Se o proporcional der menos de 1 centavo, ou a NOWPayments não mandar o
  recebido, nada entra: a recarga fica `failed` com o motivo `partial`. A
  reconferência a consulta de novo por 7 dias (no máximo a cada 30 min, até
  20 por minuto) e credita o proporcional assim que der; as parciais que
  falharam antes desta regra (2026-12-05) são acertadas do mesmo jeito,
  sem ninguém mexer.
- Se a NOWPayments disser depois que o pagamento completou (`finished`),
  entra só a diferença (lançamento com a chave `recarga_complemento:<id>`):
  no fim, o valor cheio, uma vez. Um parcial que cresce sem completar não
  credita de novo até completar; o resto é ajuste manual (abaixo).
- Estorno (`refunded`) de uma recarga parcial tira o que entrou, não o valor
  cheio. Presente parcial: o proporcional vai para quem ganhou.
- O banco recusa crédito de uma recarga acima do valor dela (CHECK em
  `creditado_centavos`).

Recargas com pagamento parcial, as mais novas primeiro:
```sql
SELECT id, user_id, valor_centavos, creditado_centavos, status, criado_em
FROM creditos_recargas WHERE motivo = 'partial' ORDER BY criado_em DESC LIMIT 50;
```

**Conferir o saldo contra o razão** (nenhuma linha = tudo certo):
```sql
SELECT s.user_id, s.saldo_centavos, COALESCE(SUM(l.valor_centavos), 0) AS razao
FROM creditos_saldos s
LEFT JOIN creditos_lancamentos l ON l.user_id = s.user_id
GROUP BY s.user_id, s.saldo_centavos
HAVING s.saldo_centavos <> COALESCE(SUM(l.valor_centavos), 0);
```

**Lançamentos dos palpites**: cada movimento de um palpite entra neste razão,
na mesma transação do palpite: `palpite_aposta` (negativo; chave
`palpite_aposta:<palpite>:<pessoa>:<o que já tinha>`), `palpite_excedente`
(a sobra devolvida na trava), `palpite_premio` e `palpite_devolucao`
(cancelado ou ninguém no lado vencedor), com a pergunta do palpite na
descrição. Os 1.000 iniciais do time e o saldo antigo dos palpites são
`ajuste` (abaixo, em "Palpites e Riot").

**Ajuste manual** (troque o nome, o valor em centavos, com sinal, e o motivo;
a chave única impede lançar duas vezes o mesmo ajuste; 1 ponto = 100):
```sql
BEGIN;
WITH u AS (SELECT id FROM users WHERE lower(username) = lower('fulano')),
l AS (
  INSERT INTO creditos_lancamentos (user_id, tipo, valor_centavos, chave, descricao)
  SELECT id, 'ajuste', 1000, 'ajuste:2026-12-03-fulano-1', 'Pagamento parcial em cripto' FROM u
  RETURNING user_id, valor_centavos
)
INSERT INTO creditos_saldos (user_id, saldo_centavos)
SELECT user_id, valor_centavos FROM l
ON CONFLICT (user_id) DO UPDATE
SET saldo_centavos = creditos_saldos.saldo_centavos + EXCLUDED.saldo_centavos, atualizado_em = NOW();
COMMIT;
```

Na VPS: `psql "$DATABASE_URL" -c "..."` com o SQL acima.

## Palpites e Riot

Palpites por pontos nas lives (`internal/palpite`, ADR 0081 e 0086): quem
está na call palpita em uma de duas opções sobre a live de alguém; o resultado
é marcado por quem abriu ou por quem transmite, ou vem da Riot no League of
Legends ou no Teamfight Tactics (`internal/riot`). **Os pontos são os comprados** (seção "Créditos"
acima: um saldo só). O palpite move o saldo pela interface `palpite.Wallet`,
que o `creditos` implementa (`cmd/wire_palpites.go`); o pacote do palpite não
importa pagamento nenhum. **Pontos não valem dinheiro**: não se sacam e não se
vendem. Qualquer ponto do saldo, inclusive o ganho num palpite, pode ir de
presente a um amigo (seção "Créditos", ADR 0088).

- **Limites:** cada palpite (o primeiro e cada aumento) é de **pelo menos 5
  pontos** e **não tem teto**: o limite é o saldo (`insufficient_points`
  quando não cobre, também com saldo negativo depois de um estorno ou
  disputa). `GET /api/palpites/pontos` manda `min_stake: 5`, `no_max_stake:
  true`, `balance_cents` (o saldo exato) e, para os apps antigos, `points` (o
  saldo em pontos inteiros, para baixo) e `max_stake: 1000000000`. O evento
  `palpite:pontos` leva `points` e `balance_cents`.
- **Pontos iniciais:** só os ids de `TECH_TEAM_USER_IDS` recebem os 1.000
  pontos iniciais, uma vez (na primeira vez que o app lê os pontos, logo
  depois do login), como `ajuste` no razão único com a chave
  `ajuste:pontos_iniciais:<id>`. Quem já tinha ganhado antes da mudança não
  ganha de novo. Mudar a lista vale no próximo reinício.
- **Não volte para um binário anterior à migration 000238.** O `.down.sql`
  não devolve os pontos às tabelas antigas: com o binário antigo de volta, o
  time veria o saldo antigo de pontos e o mesmo valor ainda no saldo único
  (contado duas vezes). Se algo der errado depois do deploy, corrija para a
  frente.
- **Migration 000238 (a mudança para um saldo só):** o saldo antigo de pontos
  de cada pessoa (`palpite_pontos_saldos`) entra no razão único em dois
  ajustes com chave por pessoa: os iniciais que ela já tinha ganhado
  (`ajuste:pontos_iniciais:<id>`) e o resto do saldo antigo
  (`ajuste:palpites_antigos:<id>`, pode ser negativo). Rodar de novo não lança
  outra vez; quem tinha créditos soma os dois (R$ 112,58 vira 112,58 pontos,
  mais o saldo antigo dos palpites). Os pontos que estavam em palpites abertos
  voltam pelo prêmio ou pela devolução, já no razão único. As tabelas antigas
  (`palpite_pontos_saldos`, `palpite_pontos_lancamentos`) ficam no banco, sem
  uso; o `down` não devolve os pontos para elas.
- **Prêmio:** quem acertou divide o bolo na proporção do que pôs, em pontos
  inteiros; o que sobra do arredondamento vai, ponto a ponto, para as maiores
  frações, e a soma paga é sempre o bolo inteiro.
- **Excesso, só no 1 contra 1:** com mais de duas pessoas não há regra
  nenhuma (a call se equilibra como quiser, sem aviso, e quem acerta divide o
  bolo inteiro). Com exatamente duas pessoas, uma de cada lado, quem está no
  lado mais pesado vê o aviso de palpite desbalanceado e escolhe "aceitar"
  (padrão: sem escolha até os palpites fecharem, aceitou) ou "retirar o
  excedente" (`POST /api/palpites/:id/excedente`, `keep` ou `withdraw`; a
  escolha não vai junto do palpite). Na trava (janela, à mão ou automática no
  LoL), na mesma transação: se o lado pesado tem H pontos, o outro L e a
  pessoa escolheu retirar, ela fica com `floor(pontos × L ÷ H)` (ou seja, L) e
  recebe o resto na hora (lançamento `palpite_excedente`); o lado leve não
  muda. O prêmio é o de sempre sobre o que ficou. Fora do 1 contra 1 o
  servidor recusa `withdraw` (403) e devolve `keep` como a escolha de todas
  as apostas, para o app que ainda não atualizou não prometer pontos de volta.
- **LoL e TFT, com o jogo em qualquer ponto (ADR 0107):** dá para abrir o
  palpite automático com a partida já em andamento, sem limite de tempo de
  jogo; os palpites fecham na janela escolhida (ou na trava à mão). Sem
  partida em andamento, o palpite espera por ela até 15 min.
- **Cancelar depois da trava:** aberto, quem abriu, quem transmite ou quem
  modera cancela direto. Travado, só quem modera sem ter palpitado cancela
  direto; quem abriu, transmite ou palpitou pede (`POST .../cancelar`), e o
  palpite cancela quando todo mundo do outro lado aceitar
  (`.../cancelar/aceitar`, `.../cancelar/recusar`). Sem ninguém do outro
  lado, cancela na hora; uma recusa encerra o pedido e outro só sai depois
  de 2 min. Os cancelamentos automáticos (6 h sem resultado, 30 min depois
  da live, partida anulada ou que não aparece) não mudam.
- **Sem chave nenhuma** o palpite manual funciona; os modos LoL, TFT, Dota 2
  e CS2 somem (`GET /api/riot/conta`, `GET /api/dota/conta` e
  `GET /api/cs2/conta` respondem `enabled:false`) e a seção "Contas de jogo"
  fica escondida. O Dota 2 não pede chave: liga com `OPENDOTA_LIGADO=1`.
- **Prévia do time (`PREVIA_DO_TIME`):** com `palpites` na lista (variable do
  GitHub de mesmo nome, que o deploy grava no `.env` da VPS; separada por
  vírgula, sem espaço), só os ids de `TECH_TEAM_USER_IDS` veem os palpites e
  a seção "Contas de jogo". Para o resto nada aparece: `GET
  /api/palpites/pontos` e `GET /api/calls/:id/palpites` respondem
  `enabled:false` (sem saldo, mesmo de quem comprou pontos, e sem palpites), as ações respondem 404
  `disabled` e `/api/riot/conta` fica desligada. **Tirar `palpites` da lista
  abre os palpites (e a conta da Riot) para todo mundo** no próximo
  reinício; para tirar o último nome, use `PREVIA_DO_TIME=nenhum` (variable
  vazia não apaga a linha do `.env` da VPS).

**Chave da Riot (`RIOT_API_KEY`)**

1. Entre em <https://developer.riotgames.com> com a conta da Riot do dono.
2. A **chave de desenvolvimento** aparece no painel e vale **24 horas** (é
   preciso renovar todo dia). Limite: 20 pedidos por segundo e 100 a cada
   2 minutos. Serve para testar; em produção ela expira e o modo LoL para.
3. A **chave pessoal** (Register Product → Personal API Key) não expira e
   tem o mesmo limite; a **chave de produção** (Production API Key) pede o
   produto descrito e um protótipo, e tem limites maiores. O cliente usa os
   limites da chave de desenvolvimento; com chave de produção, dá para subir
   em `riotapi.Client.WithLimits`.
4. Copie a chave para `RIOT_API_KEY` no `.env` (ou no secret do GitHub de
   mesmo nome) e reinicie o backend.

**Chave do TFT (`RIOT_TFT_API_KEY`, ADR 0103)**

O Teamfight Tactics é um produto à parte no portal da Riot: a chave precisa
ter acesso aos endpoints do TFT (sem acesso, a Riot responde 403 e o palpite
TFT nunca acha a partida). Copie a chave para `RIOT_TFT_API_KEY` (ou o secret
do GitHub de mesmo nome) e reinicie o backend.

- Só vale **junto da `RIOT_API_KEY`**: vincular a conta segue na chave do
  LoL. Sem a do LoL, o TFT fica desligado (o backend avisa no log).
- **Pode ser a mesma chave** do LoL, se ela tiver acesso aos dois jogos: o
  TFT usa o PUUID gravado e o mesmo limitador.
- **Chaves diferentes:** o PUUID é cifrado por chave, então, ao abrir cada
  palpite TFT, o servidor pega o PUUID da chave do TFT no account-v1 pelo
  Riot ID gravado. Quem trocou de Riot ID depois de vincular precisa vincular
  de novo (senão o modo TFT fica indisponível para a live).
- **Resultado:** 1º a 4º lugar é a primeira opção; 5º a 8º, a segunda (também
  no Double Up). A conta fora da partida anula. Só as filas normal (1090),
  ranqueada (1100) e Double Up (1160); PvE e personalizada recusam.
- A lista da call manda `tft_sharers` (quem transmite com conta vinculada,
  com o TFT ligado) ao lado de `lol_sharers`.
- O contrato dos endpoints do TFT (spectator-tft-v5 e tft-match-v1) foi
  seguido pela documentação da Riot e testado só contra servidor falso: falta
  conferir com uma chave que tenha acesso ao TFT.

**Dota 2 e CS2: resultado pelo histórico (ADR 0104)**

Dota 2 e CS2 não têm API de partida ao vivo para um jogador qualquer. Nesses
modos o servidor só fica sabendo da partida **depois que ela acaba**, lendo o
histórico do jogador num serviço de terceiros, e confere então se o palpite
foi justo. Nada roda na máquina de quem joga (sem GSI, sem login da Steam).

- **Ao abrir:** precisa da conta vinculada de quem transmite (gravada no
  palpite, como no LoL); os palpites fecham como no manual (fim da janela ou
  trava à mão). A partida não é vista.
- **Depois:** o tick consulta o histórico a partir de 10 min depois de abrir,
  no máximo a cada 60 s, procurando a primeira partida terminada que começou
  até 5 min antes de abrir. Achou: começou mais de 15 min depois de abrir,
  ou os palpites ficaram abertos depois do 5º minuto dela, ou ela terminou
  com os palpites ainda abertos, ou a partida não vale (fila, conta fora) →
  cancela e devolve tudo; senão vitória é a
  primeira opção e derrota a segunda. Nenhuma partida até 3 h 15 min depois
  de abrir → cancela. Serviço fora do ar ou 429 só adiam.
- **Cancelar:** aberto, quem abriu ou transmite cancela direto; travado, só
  quem modera (sem ter palpitado) cancela direto e o resto pede ao outro lado
  (a mesma regra dos outros modos).
- **Dota 2 (`internal/dota`, OpenDota):** nasce desligado
  (`GET /api/dota/conta` responde `enabled:false`); `OPENDOTA_LIGADO=1` liga
  o modo e a conta do Dota, no plano grátis da OpenDota (60 pedidos por
  minuto, 3.000 por dia, sem chave). `OPENDOTA_API_KEY` usa o plano pago
  (parâmetro `api_key`). A pessoa informa o
  Friend ID do Dota ou o SteamID64 em "Contas de jogo"; o servidor confere na
  OpenDota e guarda o `account_id` e o nome (`dota_contas`). Só valem as
  filas normal (`lobby_type` 0) e ranqueada (7); o resto anula. **O jogador
  precisa ligar "Expor dados públicos de partida" no Dota**: sem isso as
  partidas não aparecem e o palpite cancela pelo prazo. A partida aparece na
  OpenDota de 1 a 5 min depois do fim. A lista da call manda `dota_sharers`.
- **CS2 (`internal/cs2`, FACEIT):** só com `FACEIT_API_KEY` (chave
  server-side do App Studio em <https://developers.faceit.com>). A pessoa
  informa o nickname da FACEIT; o servidor guarda o `player_id`
  (`cs2_contas`). **Só valem partidas jogadas na FACEIT**: o matchmaking da
  Valve (Premier, Competitivo) não tem API com o horário de início. A lista
  da call manda `cs2_sharers`. O contrato foi seguido pelo swagger oficial e
  testado só contra servidor falso: falta conferir com uma chave de verdade
  (unidade de `started_at`, valores de `results.winner`) e ler os termos de
  uso da FACEIT antes de ligar em produção.

O servidor só faz leituras: conta pelo Riot ID (account-v1, rota regional da
plataforma escolhida), partida em andamento (spectator-v5; no TFT,
spectator-tft-v5) e resultado (match-v5; no TFT, tft-match-v1). Um 429 da Riot faz o cliente esperar o `Retry-After` sem pedir
nada; o palpite só adia a conferência (a cada 30 s). Mostra só o resultado de
quem transmite: nada sobre outros jogadores e nenhum ranking de acertos
(política da Riot).

## Bot de música (Maestro)

O Maestro toca música do YouTube nas chamadas de voz (`/play`, `/skip`...). Ele
precisa de dois programas no PATH do servidor; sem eles o backend sobe normalmente
e o Maestro responde "fora do ar".

- **ffmpeg**: `sudo apt-get install -y ffmpeg`.
- **yt-dlp**: use o **binário oficial** (o do `apt` fica velho e o `yt-dlp -U`
  não funciona nele). O `scripts/install-services.sh` baixa o binário para
  `~/.local/bin/yt-dlp` se não achar um no PATH, e instala o timer
  `concord-ytdlp-update.timer`, que roda `yt-dlp -U` todo dia (o YouTube muda
  com frequência e quebra versões antigas). O script também recusa seguir sem
  `ffmpeg`.

**Na VPS**, o `scripts/deploy-vps.sh` já cuida disso a cada deploy, antes de
reiniciar o `concord-server`: instala o `ffmpeg` (apt) se faltar, baixa o binário
oficial do yt-dlp para `/usr/local/bin/yt-dlp` se faltar (com `python3`) e
instala o timer de sistema `concord-ytdlp-update.timer`, que roda `yt-dlp -U` todo
dia. Sem ffmpeg o deploy falha; o timer, se der erro, só avisa. Para fazer na mão
(como root):

```bash
apt-get update && apt-get install -y ffmpeg python3
curl -fsSL https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
chmod a+rx /usr/local/bin/yt-dlp
cat >/etc/systemd/system/concord-ytdlp-update.service <<'EOF'
[Service]
Type=oneshot
ExecStart=/usr/local/bin/yt-dlp -U
EOF
cat >/etc/systemd/system/concord-ytdlp-update.timer <<'EOF'
[Timer]
OnCalendar=daily
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload && systemctl enable --now concord-ytdlp-update.timer
systemctl restart concord-server
```

O backend só procura `ffmpeg` e `yt-dlp` ao subir: depois de instalar na mão,
**reinicie o `concord-server`** (último comando acima) para o Maestro sair do
"fora do ar".

### Variáveis (`backend/.env`)

Todas opcionais; os padrões e comentários estão no `backend/.env.example`.

| Variável | Para quê |
|---|---|
| `MUSIC_MAX_PLAYERS=5` | canais de voz tocando ao mesmo tempo |
| `MUSIC_QUEUE_MAX=100` | músicas por fila |
| `MUSIC_IDLE_TIMEOUT=5m` | sem música por esse tempo, o Maestro sai da call |
| `MUSIC_CACHE_DIR` | cache das faixas (padrão: pasta temporária do sistema/concord-music) |
| `MUSIC_YT_COOKIES` | caminho do `cookies.txt` de uma conta Premium (veja abaixo) |
| `MUSIC_POT_URL` | provedor de PO token, ex.: `http://127.0.0.1:4416` (veja abaixo) |
| `MUSIC_TEST_SOURCE=1` | só para testes/e2e: tons do ffmpeg no lugar do YouTube |
| `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | app do Spotify for Developers: o "Ouvir no Spotify" da atividade abre a faixa em vez da busca ([ADR 0033](adr/0033-links-diretos-do-ouvir-tambem.md)) |

### Quando o YouTube recusa o servidor

O YouTube às vezes recusa o endereço de uma VPS ("Sign in to confirm you're not a bot" no
log). Aí o Maestro procura a mesma música no SoundCloud e só toca se artista, nome, versão e
duração baterem. Sem uma gravação igual, a música toca no player oficial do YouTube, no app de
cada pessoa ([ADR 0156](adr/0156-maestro-player-oficial.md)); só se o vídeo não puder ser
incorporado o Maestro avisa que não deu. Não precisa configurar nada, mas o servidor tem de
responder por um **domínio**: com IP, o YouTube recusa os clipes das grandes gravadoras. Para
medir quantas o SoundCloud acha: `TestMedeSegundaFonte` ([ADR 0153](adr/0153-maestro-segunda-fonte.md)).

### Cookies do YouTube Premium (opcional, 256 kbps)

Com uma conta Premium o yt-dlp pega o formato 774 (~256 kbps) em vez de ~160 kbps.

1. Numa **janela anônima**, entre na conta Premium no YouTube.
2. Exporte o `cookies.txt` com a extensão "Get cookies.txt LOCALLY" e feche a janela.
3. Salve o arquivo **fora do repositório** (ex.: `/opt/concord/cookies.txt`, só você lê).
4. Aponte `MUSIC_YT_COOKIES=/opt/concord/cookies.txt` no `.env` e reinicie o backend.

Os cookies expiram: renove quando o Maestro voltar a ~160 kbps ou falhar com
"Sign in".

### PO token (quando o YouTube bloquear o IP)

Se o YouTube marcar o IP do servidor como bot, o yt-dlp precisa de um PO token:

1. Suba o provedor: `docker compose --profile music up -d` (em `backend/`). Ele
   escuta só em `127.0.0.1:4416`.
2. Instale o plugin do yt-dlp na máquina: `pip install --user bgutil-ytdlp-pot-provider`
   (ou baixe o zip do plugin para `~/.config/yt-dlp/plugins/`).
3. Defina `MUSIC_POT_URL=http://127.0.0.1:4416` no `.env` e reinicie o backend.

### Uso de recursos

- ~1 encoder `ffmpeg` por canal tocando, além dos downloads das faixas.
- ~320 kbps de upload por pessoa ouvindo, mais o vídeo só para quem abrir.

O teste de ponta a ponta fica em `scripts/e2e-music.mjs` (backend com
`MUSIC_TEST_SOURCE=1 MUSIC_IDLE_TIMEOUT=5s`).

## Plugins criados pelo app

A página de um plugin criado em Configurações → Plugins fica no banco e sai do backend em
`/api/plugin-pages/:id`, isolada por CSP ([ADR 0128](adr/0128-plugins-com-pagina-hospedada-e-sdk.md)).

- **Aplique o Caddyfile na VPS**: o `X-Frame-Options: DENY` do app web não pode valer nessa rota, e o deploy
  não envia o Caddyfile. Rode `scripts/apply-caddyfile.sh --also https://app-salinha.bhrx.com.br root@IP deploy/Caddyfile` com ninguém em chamada.
  Sem isso o painel desses plugins fica em branco no navegador (no desktop funciona).
- Confira: `curl -sD- -o /dev/null https://app-salinha.bhrx.com.br/api/plugin-pages/preview` não pode trazer
  `X-Frame-Options`, e `curl -sI https://app-salinha.bhrx.com.br/` tem de trazer.
- Quem revisa e tira do ar é `TECH_TEAM_USER_IDS`, em Área do time → Plugins.
- `site/dev/salinha-plugin.js` é o SDK; o backend leva uma cópia em `internal/plugin/sdk/`. Mudou um, copie
  para o outro (o teste `TestEmbeddedSDKMatchesSite` confere).

## Plugin oficial Placar ao vivo

Jogos do Atlético-MG e do Cruzeiro, ao vivo, numa página estática do `site/`. Depende da base de plugins
(PR #514) e não muda o backend.

- A página sai no deploy do site em `https://<domínio do site>/plugins/placar/`.
- **Antes de abrir a página, aplique o Caddyfile na VPS**: o deploy do site não o aplica. Rode
  `scripts/apply-caddyfile.sh root@IP deploy/Caddyfile` (o reload fecha os WebSockets: faça sem ninguém em
  chamada) e confira com `curl -sI https://salinha.bhrx.com.br/plugins/placar/app.js | grep -i access-control-allow-origin`.
  Se a página já tiver sido aberta sem o cabeçalho, limpe o cache do Cloudflare para `/plugins/*`.
- Para cadastrar, pela API: `POST /api/plugins` com o nome e a descrição dos textos aprovados (`Placar ao
  vivo` e `Jogos do Atlético-MG e do Cruzeiro, ao vivo`), `panel_url` apontando para essa página e
  `"icon": "bola"` (o botão na barra vira a bola de futebol; sem o campo, fica o quebra-cabeça). Exemplo:
  `{"name":"Placar ao vivo","description":"Jogos do Atlético-MG e do Cruzeiro, ao vivo","panel_url":"https://salinha.bhrx.com.br/plugins/placar/","icon":"bola"}`.
- Depois, alguém de `TECH_TEAM_USER_IDS` aprova em Área do time → Plugins (ou `PATCH /api/plugins/:id/review`
  com `{"status":"approved"}`).
- Os dados vêm da API pública da ESPN, chamada pelo navegador ([ADR 0057](adr/0057-placar-com-a-api-publica-da-espn.md)).
- Plugin com `<script type="module">` precisa de `Access-Control-Allow-Origin` nos arquivos: o iframe isolado tem origem opaca. O `deploy/Caddyfile` (e o `.modelo`) mandam `Access-Control-Allow-Origin *` em `/plugins/*`, depois de aplicado na VPS (passo acima).

## Segurança

Com o playit, login e mensagens trafegam **sem criptografia** (HTTP). Na VPS
com Caddy, tudo vai por HTTPS/WSS. A mídia das chamadas vai criptografada
no trajeto (DTLS-SRTP do WebRTC) até o LiveKit, que a descriptografa para
repassar: não é criptografia de ponta a ponta (o servidor poderia acessar a
mídia). O que guardamos e por quanto tempo está em `site/privacidade.html`. Numa VPS sem firewall, o `docker-compose.yml` já deixa
o Postgres e a API do LiveKit só em `127.0.0.1`.
