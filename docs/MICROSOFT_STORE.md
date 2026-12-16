# Salinha na Microsoft Store

Passo a passo para enviar o app desktop do Windows à Microsoft Store. A decisão técnica está no
[ADR 0106](adr/0106-pacote-da-microsoft-store.md). O instalador `-setup.exe` (NSIS) continua igual;
o pacote da loja é um build à parte.

Marcado com **[não confirmado]**: o que não deu para conferir sem a conta do Partner Center ou
sem uma máquina Windows de verdade. Políticas citadas: [Microsoft Store Policies 7.20](https://learn.microsoft.com/en-us/windows/apps/publish/store-policies)
(em vigor desde 22/10/2026).

## Como o pacote funciona

- Formato AppX (`Salinha-<versão>-store.appx`), x64, Windows 10 2004 ou mais novo. Vai **sem
  assinatura**: a loja assina ao publicar.
- Quem atualiza é a loja. O atualizador próprio fica desligado e o modal de versão obrigatória
  mostra "Abrir a Microsoft Store" (abre a página do app na loja).
- "Iniciar com o Windows": some das configurações do app. É uma tarefa de inicialização do
  pacote, desligada até a pessoa ligar em Configurações do Windows → Aplicativos → Inicialização.
  Ligada, abre o app na bandeja, como no instalador.
- Links `salinha://convite/...`: registrados pelo manifesto do pacote.
- Microfone, câmera e internet declarados no manifesto, mais `runFullTrust` (app desktop).

## 1. Conta de desenvolvedor

1. Criar a conta em <https://storedeveloper.microsoft.com> → **Get started**. É de graça para pessoa e
   empresa (conferido em 16/12/2026); entrar direto pelo Partner Center cai no fluxo antigo.
2. **Tipo de conta: prefira empresa (company).** A política 10.8.3 exige conta de empresa quando o
   produto pede "informação financeira", e a lista inclui "iniciar transações de criptomoeda". A
   recarga de pontos por cripto (NOWPayments) acontece no navegador e é opcional, mas a Microsoft
   pode entender que conta. Com conta individual, o risco de reprovação existe
   **[não confirmado como a Microsoft trata o caso]**. Alternativa, se a conta for individual:
   esconder a recarga por cripto no app da loja (não feito; seria outra mudança).
   A política 10.14 também pede conta de empresa para quem age "em relação ao seu negócio", e a
   Salinha vende pontos com CNPJ. Conta individual não vira empresa depois: é preciso criar outra.
3. Conta de empresa pede verificação da empresa (número DUNS ou documento oficial, como o
   comprovante do CNPJ) e um e-mail do domínio dela. Por documento, leva de 3 a 5 dias úteis.

## 2. Reservar o nome e copiar a identidade

1. Partner Center → **Apps e jogos** → **Novo produto** → **App MSIX ou PWA** → reservar o nome
   (ex.: "Salinha"). Se o nome estiver tomado, escolha outro **[não confirmado se "Salinha" está
   livre]**.
2. No produto: **Gerenciamento do produto** → **Identidade do produto**. Copie:

   | Campo no Partner Center | Variável do repositório |
   |---|---|
   | `Package/Identity/Name` | `SALINHA_STORE_IDENTITY_NAME` |
   | `Package/Identity/Publisher` (começa com `CN=`) | `SALINHA_STORE_PUBLISHER` |
   | `Package/Properties/PublisherDisplayName` | `SALINHA_STORE_PUBLISHER_NAME` |
   | ID da Store (ex.: `9NBLGGH4R32N`) | `SALINHA_STORE_PRODUCT_ID` |

3. No GitHub: **Settings → Secrets and variables → Actions → Variables** → criar as quatro
   (são variáveis, não segredos: nada disso é sigiloso). Sem elas o workflow gera um pacote de
   teste (`Salinha.Teste`, `CN=SalinhaTeste`), que a loja recusa.

## 3. Gerar o pacote

1. GitHub → **Actions** → **Microsoft Store** → **Run workflow** (branch `main` depois do merge).
   Em `versao`, deixe vazio para usar a versão publicada no servidor, ou informe uma maior que a
   última enviada à loja (a loja recusa versão igual ou menor).
2. Ao terminar, baixe o artefato `salinha-microsoft-store-<versão>`:
   - `Salinha-<versão>-store.appx`: **é este que vai para a loja**.
   - `Salinha-<versão>-teste-assinado.appx` e `salinha-teste.cer`: cópia assinada com um
     certificado descartável, só para testar numa máquina antes de enviar.
   - `wack.xml`: relatório do Windows App Certification Kit rodado no runner. O esperado é
     "resultado geral: PASS" com uma falha só no teste **opcional** "Blocked executables": ele
     acha as palavras `cmd`, `reg`, `bash` etc. dentro do Chromium/Electron e o `powershell` que o
     app usa para ver a música e as janelas abertas (atividade). Isso não reprova sozinho.
3. Testar numa máquina Windows (recomendado antes do primeiro envio): instale o `salinha-teste.cer`
   em **Computador local → Pessoas Confiáveis**, abra o `-teste-assinado.appx` e confira microfone,
   câmera, live com som da janela, overlay, atalhos globais, notificações, convite `salinha://` com
   o app fechado e aberto, e a tarefa de inicialização. Depois desinstale e remova o certificado.
   Não instale junto com o `-setup.exe` na mesma máquina (o ADR explica).

## 4. Envio (submission)

### Preços e disponibilidade
- Preço: **gratuito**. Mercados: Brasil (ou todos, se o dono quiser). Visibilidade: pública.

### Propriedades
- Categoria: **Social** (subcategoria, se pedir: comunicação/chat) **[não confirmado o nome exato
  das categorias]**.
- URL da política de privacidade: <https://salinha.bhrx.com.br/privacidade.html> (obrigatória: o
  app coleta dados pessoais, política 10.5.1). Site: <https://salinha.bhrx.com.br>. Contato de
  suporte: o e-mail do dono.
- "Acessa, coleta ou transmite informações pessoais": **sim**.
- Requisitos do sistema: microfone e câmera recomendados (não obrigatórios).

### Classificação etária (questionário IARC, política 11.11)
Responda com o que o app faz hoje; a classificação sai do questionário. Pontos que pesam:
- Pessoas conversam entre si (texto, voz, vídeo e transmissão de tela) com conteúdo que a equipe
  não aprova antes: **sim**.
- Compartilha a localização: **não**. Compras digitais dentro do app: **sim** (pontos).
- **Palpites com pontos comprados**: responda **sim** a jogo de azar simulado/apostas com moeda
  virtual. Os pontos não viram dinheiro (termos de uso, itens 7 e 8), então não é "jogo de azar
  real" (política 11.14, que proíbe jogo de azar real no Brasil). Mas pontos ganhos em palpite
  podem ser enviados de presente a outra pessoa: se a Microsoft entender isso como valor fora do
  app, reprova. **[não confirmado qual classificação sai; espere 16 ou 18 anos]**.

### Pacotes
- Envie `Salinha-<versão>-store.appx`. Família de dispositivos: só **Desktop**.

### Listagem na loja (pt-BR)
O pacote declara só português do Brasil (política 10.7): a listagem também.
- Descrição: precisa dizer que o app exige conta e servidor da Salinha (política 10.2.4, se
  aplicável) e **os tipos e a faixa de preço das compras** (política 10.8.4): pontos de **R$ 5 a
  R$ 1.000** por recarga, R$ 1 = 1 ponto, pagos por Pix/cartão (Stripe) ou cripto (NOWPayments) no
  navegador. O texto da listagem é texto que o usuário final lê: precisa da aprovação do dono.
- Capturas de tela: pelo menos uma (1366×768 ou maior) **[não confirmado o mínimo atual]**.
- Logos da loja: gere do `frontend/build/icon.png` (1:1, 300×300 ou maior).

### Opções de envio → Notas para a certificação
- **Conta de teste**: o app só funciona com login. Crie uma conta para o revisor (e-mail e senha)
  num servidor com canais de texto e voz, e escreva aqui como entrar e o que testar (política 10.3).
- **Capacidade restrita `runFullTrust`**: justificativa, por exemplo: "App desktop Win32 (Electron)
  com chamadas de voz e vídeo, transmissão de tela com o som da janela por um processo auxiliar
  incluído no pacote e atalhos globais de teclado para microfone."
- **Compras por API de terceiro** (política 10.8.2): avise que os pontos são comprados por Stripe
  Checkout e NOWPayments, abertos no navegador depois do login, e que o app não é jogo. Se o
  formulário tiver a pergunta sobre API de compra de terceiros, responda **sim**
  **[não confirmado onde fica a pergunta no formulário atual]**.

## 5. Conteúdo gerado pelos usuários (política 11.12)

Já atende, conferir antes de enviar:
- Termos de uso e regras de conduta no site (<https://salinha.bhrx.com.br/termos.html>, item 3) e
  dentro do app (cadastro e Configurações → Privacidade).
- Denúncia de mensagens e perfis dentro do app (ADR 0102), revisada pelo time.
- Remover conteúdo quando a Microsoft pedir: pelo painel do time.

## 6. Depois de publicado

- Versão nova na loja: rode o workflow com a versão nova e faça um novo envio com o `.appx`. A
  certificação leva de horas a alguns dias.
- **Versão obrigatória** (ADR 0066): marcar uma versão como obrigatória bloqueia o app da loja até
  a versão nova passar na certificação. Evite marcar obrigatória sem antes enviar à loja.
- A loja atualiza sozinha os apps instalados por ela.

## Riscos de reprovação

| Risco | Política | O que fazer |
|---|---|---|
| Recarga por criptomoeda com conta individual | 10.8.3, 10.14 | conta de empresa, ou tirar a cripto do app da loja |
| Palpites com pontos comprados vistos como aposta | 11.14, 11.11 | responder o IARC com jogo de azar simulado; deixar claro na descrição que pontos não viram dinheiro |
| Pontos enviados entre pessoas vistos como valor real | 10.8.2 (último item), 11.14 | explicar nas notas que pontos não são sacáveis nem vendáveis (termos, item 7) |
| Molduras de avatar com personagens de terceiros (Goku, Naruto, Pikachu...) | 11.2 | tirar, ou não oferecer no app da loja (decisão do dono, não feito) |
| Revisor sem conta não consegue testar | 10.3 | conta de teste nas notas |
| Faixa de preço ausente da descrição | 10.8.4 | pôr R$ 5 a R$ 1.000 na descrição |
| Justificativa fraca do `runFullTrust` | 10.6 | texto acima nas notas |
| Política de privacidade desatualizada | 10.5.1 | conferir se cita pontos, pagamentos, atividade de jogo e música, e relatório de erros |
| PowerShell e `tasklist` chamados pelo app (atividade: jogo, música, janelas) | WACK "Blocked executables" (opcional) | citar nas notas para a certificação, se perguntarem |
| Mídia, GIFs e plugins de terceiros carregados da internet | 10.2.2 | é conteúdo, não muda a função do app; os plugins rodam em iframe isolado (ADR 0056). Citar nas notas se perguntarem |

## O que não foi testado

- O app instalado de verdade, com uma pessoa usando: microfone e câmera dentro do pacote, som da
  janela pelo `concord-audio.exe`, overlay nativo, atalhos globais (`uiohook-napi`), notificações e
  clique nelas, convite `salinha://` e a tarefa de inicialização com `--hidden`. O workflow só
  instala uma cópia assinada no runner, abre e confere que fica aberta.
- O envio em si (sem conta no Partner Center) e o resultado da certificação.
