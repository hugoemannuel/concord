package apidoc

import (
	"net/http"

	"gin-quickstart/backend/internal/role"
)

const needsManageRole = "Pede Gerenciar cargos, e o cargo precisa estar abaixo do seu mais alto."

var (
	roleBody = []field{
		text("name", "").max(32), integer("color", "A cor como número (0xRRGGBB). Sem color_style, vira cor lisa.").min(0).max(0xFFFFFF), flag("clear_color", "true tira a cor."),
		oneOf("color_style", "gradient pede color e color_secondary; holographic tem cores próprias.", role.StyleSolid, role.StyleGradient, role.StyleHolographic),
		integer("color_secondary", "A segunda cor do degradê.").min(0).max(0xFFFFFF), flag("hoist", "Mostra quem tem o cargo separado na lista de membros."),
		permBits, flag("mentionable", "Qualquer pessoa pode mencionar o cargo."),
		flag("auto_assign", "Atribui o cargo automaticamente a novos membros (só Administrador; incompatível com permissão de Administrador)."),
	}
	roleIconFile = []field{file("file", "PNG, JPEG ou WebP sem animação, quadrada, até 256 px e 256 KB.").must()}
)

var roleOps = map[string]op{
	"GET /api/servers/:id/roles":                 {answer: []role.Role{}, note: "Do mais alto para o mais baixo."},
	"POST /api/servers/:id/roles":                {body: roleBody, answer: role.Role{}, status: http.StatusCreated, note: "Pede Gerenciar cargos. Sem name, o cargo se chama \"novo cargo\". Você só dá permissões que tem. Até 50 cargos por servidor."},
	"PATCH /api/servers/:id/roles/:roleId":       {body: roleBody, answer: role.Role{}, note: needsManageRole + " Campo que não veio fica como está. Você só muda permissões que tem. No @everyone só mudam as permissões; no cargo Bots, as permissões e a cor."},
	"DELETE /api/servers/:id/roles/:roleId":      {fields: doneAnswer, note: needsManageRole + " Não vale para @everyone, Bots nem para o cargo de um bot que está no servidor."},
	"PUT /api/servers/:id/roles/order":           {body: []field{texts("role_ids", "Todos os cargos, do mais alto para o mais baixo, sem o @everyone. O cargo Bots pode faltar; se vier, é o último.").must()}, answer: []role.Role{}, note: "Pede Gerenciar cargos. Só mudam de lugar os cargos abaixo do seu mais alto."},
	"POST /api/servers/:id/roles/:roleId/icon":   {file: roleIconFile, answer: role.Role{}, note: needsManageRole},
	"PUT /api/servers/:id/roles/:roleId/icon":    {body: []field{text("emoji", "Um emoji comum só; os do servidor não valem.").must()}, answer: role.Role{}, note: needsManageRole},
	"DELETE /api/servers/:id/roles/:roleId/icon": {answer: role.Role{}, note: needsManageRole},
}
