# Plugins abertos a todos: plano

- Data: 2026-12-23
- ADR: [0133](../../adr/0133-plugins-com-pagina-hospedada-e-sdk.md) (substitui partes do 0056)
- Pedido: qualquer pessoa cria um plugin (à mão ou com IA), usa na hora e pede para entrar na
  vitrine; o time revisa pela tela.

## Decisões

| Decisão | Por quê |
|---|---|
| A página é guardada pela Salinha e servida em `/api/plugin-pages/:id` com CSP `sandbox` | Quem cria não precisa hospedar nada; a origem opaca vale até numa aba |
| Aba comum recebe um aviso no lugar da página | O endereço seria o do app: um login falso ali enganaria |
| Sem rede por padrão; a permissão `internet` libera | Plugin que lê o canal não tem para onde mandar o que leu, e quem abre não entrega o IP |
| Editar é publicar uma versão; a aprovada continua no ar até o time aprovar a nova | O autor não troca o conteúdo depois de aprovado |
| Permissões por versão; o membro aceita ao ligar, e de novo se a versão pedir mais | Consentimento vale para o que foi mostrado |
| SDK por `postMessage` só para o aperto de mão; depois, um `MessagePort` | A porta morre com o documento: página para onde o iframe navegar não herda a conversa |
| `GET /plugins` e `GET /servers/:id/plugins` só trazem os hospedados com `?hosted=1` | App antigo não sabe mostrar "não verificado" nem pedir permissão |

## Etapas (cada uma com teste antes)

1. **Estrutural (backend)**: separar `service.go`, `repository.go` e `handler.go` por
   responsabilidade (catálogo, instalação, revisão).
2. **Banco**: `plugins` ganha `source`, versões, permissões e link; tabelas de versões,
   armazenamento e denúncias; `member_plugins.permissions`.
3. **Autoria**: criar, publicar versão (guarda 10), link, apagar, pedir a vitrine.
4. **Página**: cabeçalhos, SDK embutido, prévia em memória, aviso na aba.
5. **Instalação e consentimento**: não verificado em servidor que a pessoa gerencia.
6. **Armazenamento**: limites, versão por chave, aviso em tempo real.
7. **Revisão e denúncia**: fila, aprovar a versão vista, recusar, tirar do ar.
8. **Caddy**: `X-Frame-Options` fora dessa rota, com teste.
9. **SDK e ponte no app**.
10. **Telas**: Configurações → Plugins (meus, criar, IA, modelos, vitrine), painel com
    consentimento, link `/plugins/:id`, revisão em `/time/plugins`, oficiais.
11. **Prova**: navegador (web) e Electron; plugin criado pelo caminho da IA.
