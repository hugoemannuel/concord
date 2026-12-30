package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/audit"
	"gin-quickstart/backend/internal/boasvindas"
	"gin-quickstart/backend/internal/invitelink"
	"gin-quickstart/backend/internal/joinrequest"
	"gin-quickstart/backend/internal/role"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/serverprofile"
)

// serverDetails: o que GET /servers/:id devolve.
type serverDetails = struct {
	Server  server.Server         `json:"server"`
	Members []server.ServerMember `json:"members"`
	Roles   []role.Role           `json:"roles"`
}

const (
	needsManageServer = "Pede Gerenciar servidor."
	needsAdmin        = "Pede Administrador."
)

var (
	serverName   = text("name", "").max(100).must()
	inviteAnswer = []field{text("code", "").must()}
	inviteName   = text("name", "Letras minúsculas sem acento, números e hífen.").with("minLength", invitelink.MinName).max(invitelink.MaxName).must()

	auditQuery = []field{
		text("actor_id", "Só o que esta pessoa fez."), oneOf("action", "Só esta ação.").with("enum", audit.Actions),
		integer("before", "O next_before da página anterior."), integer("limit", "Padrão 50.").min(1).max(100),
	}

	artPreset = oneOf("preset", "Degradê pronto; \"\" é o padrão.", "", "noite", "rosa", "vermelho", "laranja", "amarelo", "roxo", "azul", "turquesa", "verde", "cinza")
	artImage  = text("image", "A url devolvida por /profile/image; \"\" tira.")
	// customLook: a parte do fundo feita à mão.
	customLook = nested("custom", "Cores e ajustes feitos à mão, por cima do fundo pronto. Sem ele, ficam os que já havia; {} volta ao padrão; o que veio troca tudo.",
		texts("colors", "Cor do fundo, #rrggbb; mais de uma vira degradê.").max(serverprofile.MaxBannerColors),
		integer("angle", "Ângulo do degradê, em graus.").min(0).max(serverprofile.MaxBannerAngle),
		text("border", "Cor da borda, #rrggbb."), text("text", "Cor do texto, #rrggbb. O app ajusta o tom se ficar difícil de ler."),
		integer("blur", "Desfoque da imagem, em px.").min(0).max(serverprofile.MaxThemeBlur),
		text("position", "Parte da imagem que continua à vista quando ela não cabe. Sem ela, o centro.").with("enum", serverprofile.ThemePositions))
	cardBody = []field{
		nested("banner", "A imagem vale mais que as cores, e as cores mais que o preset.", artPreset, artImage,
			texts("colors", "Cores #rrggbb; mais de uma vira degradê.").max(serverprofile.MaxBannerColors),
			integer("angle", "Ângulo do degradê, em graus.").min(0).max(serverprofile.MaxBannerAngle)),
		list("traits", "", fields([]field{text("emoji", "Só emoji comum.").max(serverprofile.MaxTraitEmoji), text("text", "").max(serverprofile.MaxTraitText).must()})).max(serverprofile.MaxTraits),
		text("description", "").max(serverprofile.MaxDescription),
		list("games", "", fields([]field{text("name", "").max(serverprofile.MaxGameName).must(), integer("app_id", "Número do jogo na Steam."), text("icon_hash", "Ícone do jogo na Steam.")})).max(serverprofile.MaxGames),
		flag("private", "true: só quem é membro ou foi convidado vê o cartão."),
		nested("strip", "A faixa no alto da lista de canais. Não aceita imagem animada.", artPreset, artImage),
		nested("theme", "O fundo do servidor. Não aceita imagem animada.", text("starter", "Id de um fundo pronto do app; \"\" é nenhum.").max(32), artImage, integer("dim", "Quanto escurecer a imagem. Sem ele, 0.").min(0).max(100), customLook),
		nested("tag", "A tag que os membros usam ao lado do nome.", text("name", "Letras e números, sem acento; \"\" tira a tag.").max(serverprofile.MaxTagName).must(),
			oneOf("badge", "Obrigatório com nome.", "folha", "espada", "coracao", "chama", "gota", "caveira", "lua", "raio", "cristal", "cogumelo", "estrela", "coroa", "escudo", "fantasma", "pata", "planeta", "foguete", "dado", "nota", "controle"),
			text("color", "#rrggbb. Obrigatório com nome.")),
	}

	welcomeBody = []field{
		flag("enabled", "Ligar pede uma mensagem, uma regra ou uma pergunta."), text("message", "").max(boasvindas.MaxMessage),
		texts("channel_ids", "Canais sugeridos.").max(boasvindas.MaxChannels),
		list("rules", "Quem entra só participa depois de aceitar.", object{"type": "string", "maxLength": boasvindas.MaxRule}).max(boasvindas.MaxRules),
		list("questions", "", fields([]field{
			text("id", "Mande o que veio no GET para manter as respostas já dadas; sem ele, a pergunta é nova."), text("text", "").max(boasvindas.MaxQuestion).must(),
			flag("multiple", "Deixa escolher mais de uma."), flag("required", ""),
			list("options", "Pelo menos uma.", fields([]field{
				text("id", "Como o id da pergunta."), text("text", "").max(boasvindas.MaxOption).must(),
				texts("role_ids", "Cargos que a resposta dá. Não vale cargo com permissão de moderação ou administração.").max(boasvindas.MaxRolesPerOption),
			})).max(boasvindas.MaxOptions).must(),
		})).max(boasvindas.MaxQuestions),
		flag("ask_again", "Quem já aceitou as regras precisa aceitar de novo."),
	}

	linkBody = []field{
		integer("expires_in", "Validade em segundos. 0 ou sem o campo: não vence.").with("enum", []int{0, 1800, 3600, 21600, 43200, 86400, 604800}),
		integer("max_uses", "0 ou sem o campo: sem limite.").with("enum", []int{0, 1, 5, 10, 25, 50, 100}),
	}
)

var serverOps = map[string]op{
	"GET /api/servers":                        {answer: []server.Server{}},
	"POST /api/servers":                       {body: []field{serverName}, answer: server.Server{}, status: http.StatusCreated, note: "Já nasce com os canais geral, avisos e musica. O ícone vai depois, em /icon."},
	"GET /api/servers/:id":                    {answer: serverDetails{}},
	"PUT /api/servers/:id":                    {body: []field{serverName}, answer: server.Server{}, note: needsManageServer},
	"POST /api/servers/:id/icon":              {file: imageFile, answer: server.Server{}, note: needsManageServer},
	"DELETE /api/servers/:id/icon":            {answer: server.Server{}, note: needsManageServer},
	"PUT /api/servers/:id/primary-channel":    {body: []field{text("channel_id", "Canal de texto deste servidor.").must()}, answer: server.Server{}, note: needsManageServer + " É onde saem os avisos do servidor, como os aniversários."},
	"GET /api/servers/:id/card":               {query: []field{text("invite", "Código de convite do servidor, para ver um cartão privado sem ser membro.")}, answer: serverprofile.Card{}, note: "Cartão privado que você não pode ver volta só com locked true."},
	"PUT /api/servers/:id/profile":            {body: cardBody, answer: serverprofile.Card{}, note: needsManageServer + " Campo que não veio fica como está; o que veio é trocado inteiro (listas e objetos também)."},
	"POST /api/servers/:id/profile/image":     {query: []field{oneOf("use", "Obrigatório para imagem animada, que só o banner aceita.", "banner")}, file: imageFile, fields: []field{text("url", "").must(), flag("animated", "").must()}, status: http.StatusCreated, note: needsManageServer + " Só guarda a imagem: para ela aparecer, mande a url em image no PUT /profile. Imagem animada precisa do static."},
	"GET /api/servers/:id/audit-log":          {query: auditQuery, answer: audit.Page{}, note: "Pede Ver registro de auditoria. Do mais novo para o mais antigo."},
	"GET /api/servers/:id/boas-vindas/config": {answer: boasvindas.AdminView{}, note: needsManageServer + " role_problems: os cargos que as respostas deixaram de dar (power: o cargo ganhou permissão demais; hierarchy: quem o escolheu não pode mais dá-lo)."},
	"PUT /api/servers/:id/boas-vindas/config": {body: welcomeBody, answer: boasvindas.AdminView{}, note: needsManageServer + " Troca tudo: campo que não veio fica vazio ou desligado. Pôr um cargo novo numa resposta pede também Gerenciar cargos e um cargo acima dele."},

	"GET /api/invites":                             {answer: []server.ServerInvite{}, note: "Só os que ainda esperam resposta."},
	"POST /api/invites/join":                       {body: []field{text("code", "Só o código, não o endereço inteiro. Vale também o nome do link.").must()}, answer: server.Server{}, note: "Quem já é membro recebe o servidor do mesmo jeito."},
	"POST /api/invites/:id/accept":                 {fields: doneAnswer},
	"POST /api/invites/:id/decline":                {fields: doneAnswer},
	"POST /api/servers/:id/invite":                 {body: []field{text("user_id", "Um amigo seu que ainda não é membro.").must()}, fields: doneAnswer, status: http.StatusCreated, note: "Pede Criar convite."},
	"GET /api/servers/:id/invites":                 {answer: []server.ServerInvite{}, note: "Pede Criar convite. Só os que ainda esperam resposta."},
	"GET /api/servers/:id/invite-code":             {fields: inviteAnswer, note: "Pede Criar convite."},
	"POST /api/servers/:id/invite-code/reset":      {fields: inviteAnswer, note: needsManageServer + " O código antigo para na hora."},
	"GET /api/servers/:id/invite-links":            {query: []field{oneOf("mine", "Só os seus, mesmo gerenciando o servidor.", "1")}, answer: []invitelink.Link{}, note: "Pede Criar convite ou Gerenciar servidor. Quem não gerencia o servidor vê só os seus. Vencidos e esgotados não aparecem."},
	"POST /api/servers/:id/invite-links":           {body: linkBody, answer: invitelink.Link{}, status: http.StatusCreated, note: "Pede Criar convite. Até 50 ativos por servidor e 60 criados por hora."},
	"DELETE /api/servers/:id/invite-links/:linkId": {note: "Quem criou apaga os seus; os dos outros pedem Gerenciar servidor."},
	"GET /api/servers/:id/invite-name":             {answer: invitelink.Name{}, note: "Pede Criar convite ou Gerenciar servidor. name vazio: o servidor não tem."},
	"GET /api/servers/:id/invite-name/check":       {query: []field{text("name", "").must()}, answer: invitelink.Check{}, note: needsManageServer + " Nome que não serve responde 200 com available false e reason: invalid, reserved ou taken."},
	"PUT /api/servers/:id/invite-name":             {body: []field{inviteName}, answer: invitelink.Name{}, note: needsManageServer + " Até 5 trocas a cada 24 horas. O nome antigo fica livre na hora."},
	"DELETE /api/servers/:id/invite-name":          {answer: invitelink.Name{}, note: needsManageServer},

	"GET /api/servers/:id/join-requests":                     {answer: []joinrequest.Pending{}, note: needsAdmin + " Só os que ainda esperam resposta."},
	"POST /api/servers/:id/join-requests/:requestId/approve": {note: needsAdmin},
	"POST /api/servers/:id/join-requests/:requestId/decline": {note: needsAdmin},
}
