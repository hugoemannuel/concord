package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/castigo"
	"gin-quickstart/backend/internal/server"
)

// punishTimes: os prazos de castigo, em segundos.
func punishTimes() []int {
	out := make([]int, len(castigo.Durations))
	for i, d := range castigo.Durations {
		out[i] = int(d.Seconds())
	}
	return out
}

const (
	belowYou       = " Só vale para quem tem o cargo mais alto abaixo do seu."
	memberRoleRule = "Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto. Os cargos do dono só ele muda."
	punishRule     = "Cada efeito pede a sua permissão no servidor: speak, Silenciar membros; listen, Ensurdecer membros; connect, Desconectar membros."
)

var (
	memberRoles = []field{text("user_id", "").must(), texts("role_ids", "Todos os cargos da pessoa, já com a mudança.").must()}
	punishBody  = []field{
		text("user_id", "").must(),
		nested("effects", "Pelo menos um.", flag("speak", "Sem falar."), flag("connect", "Sem entrar em chamada."), flag("listen", "Sem ouvir.")).must(),
		integer("duration", "Segundos.").with("enum", punishTimes()).must(),
	}
)

var memberOps = map[string]op{
	"DELETE /api/servers/:id/members/:userId":               {fields: doneAnswer, note: "Pede Expulsar membros." + belowYou},
	"PUT /api/servers/:id/members/:userId/nickname":         {body: []field{text("nickname", "\"\", null ou sem o campo: tira o apelido.").max(server.MaxNickname).orNull()}, answer: server.NicknameEvent{}, note: "O próprio pede Alterar apelido; o dos outros, Gerenciar apelidos, e não vale para o dono nem para quem tem cargo acima do seu."},
	"PUT /api/servers/:id/members/:userId/roles/:roleId":    {fields: memberRoles, note: memberRoleRule},
	"DELETE /api/servers/:id/members/:userId/roles/:roleId": {fields: memberRoles, note: memberRoleRule},
	"POST /api/servers/:id/leave":                           {fields: doneAnswer, note: "O dono não pode sair."},
	"GET /api/servers/:id/bans":                             {answer: []server.Ban{}, note: "Pede Banir membros."},
	"POST /api/servers/:id/bans":                            {body: []field{text("user_id", "Vale também para quem não está no servidor.").must(), text("reason", "").max(512)}, fields: doneAnswer, status: http.StatusCreated, note: "Pede Banir membros." + belowYou},
	"DELETE /api/servers/:id/bans/:userId":                  {fields: doneAnswer, note: "Pede Banir membros."},
	"GET /api/servers/:id/castigos":                         {answer: []castigo.Castigo{}, note: "Qualquer membro vê. Cada campo _until diz até quando o efeito vale; null: não vale."},
	"POST /api/servers/:id/castigos":                        {body: punishBody, answer: castigo.Castigo{}, note: punishRule + belowYou + " Soma ao castigo que a pessoa já tem: em cada efeito fica o prazo mais longo."},
	"DELETE /api/servers/:id/castigos/:userId":              {fields: okAnswer, note: "Tira todos os efeitos de uma vez. " + punishRule + belowYou},
	"GET /api/users/me/server-roles":                        {answer: map[string][]string{}, note: "O id de cada servidor com os ids dos seus cargos nele. Servidor em que você não tem cargo não aparece."},
	"GET /api/presence":                                     {query: []field{text("ids", "Ids das pessoas, separados por vírgula.").must()}, answer: map[string]string{}, note: "O id de cada pessoa com online, idle, dnd ou offline. Quem está invisível aparece como offline, e também quem não tem amizade, servidor nem grupo em comum com quem pergunta."},
}
