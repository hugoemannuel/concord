// Package role cuida dos cargos de cada servidor: criar, editar, apagar,
// reordenar e dar/tirar cargo de membro, sempre respeitando a hierarquia.
package role

import (
	"errors"

	"gin-quickstart/backend/internal/permission"
)

type Role = permission.Role

// MaxRoles por servidor, fora o @everyone.
const MaxRoles = 50

const maxNameLength = 32

var (
	ErrRoleNotFound        = errors.New("cargo não encontrado")
	ErrEveryoneRole        = errors.New("o @everyone não pode ser apagado, renomeado nem movido")
	ErrBotRole             = errors.New("o cargo Bots é fixo do servidor e não pode ser apagado, movido nem atribuído a outros usuários")
	ErrManagedRole         = errors.New("este cargo é de um bot: só ele usa, e o cargo sai quando o bot sai do servidor")
	ErrRoleHierarchy       = errors.New("você só mexe em cargos abaixo do seu cargo mais alto")
	ErrCannotGrant         = errors.New("você não pode dar uma permissão que não tem")
	ErrTooManyRoles        = errors.New("limite de cargos do servidor atingido")
	ErrInvalidName         = errors.New("o nome do cargo precisa ter de 1 a 32 caracteres")
	ErrInvalidColor        = errors.New("cor inválida")
	ErrInvalidOrder        = errors.New("a ordem precisa ter exatamente os cargos do servidor")
	ErrMemberNotFound      = errors.New("membro não encontrado")
	ErrOwnerRoles          = errors.New("só o dono do servidor mexe nos cargos dele")
	ErrAutoAssignAdminOnly = errors.New("apenas administradores podem configurar a atribuição automática de cargos")
	ErrAutoAssignAdminRole = errors.New("cargos com permissão de Administrador não podem ser atribuídos automaticamente")
)

// Input são os campos editáveis; nil = não mexe. ClearColor tira a cor.
type Input struct {
	Name       *string `json:"name"`
	Color      *int    `json:"color"`
	ClearColor bool    `json:"clear_color"`
	// ColorStyle (solid, gradient ou holographic) e a segunda cor do degradê
	// (ADR 0112). Color sem ColorStyle é o app antigo: a cor volta a ser lisa.
	ColorStyle     *string `json:"color_style"`
	ColorSecondary *int    `json:"color_secondary"`
	Hoist          *bool   `json:"hoist"`
	Permissions    *int64  `json:"permissions"`
	// Mentionable: qualquer pessoa pode mencionar o cargo no chat (ADR 0065).
	Mentionable *bool `json:"mentionable"`
	// AutoAssign: novos membros recebem este cargo ao entrar (issue #975).
	AutoAssign *bool `json:"auto_assign"`
}

// changesIdentity: mexe no que é fixo no @everyone (nome, cor, lista
// separada, ser mencionável e atribuição automática).
func (in Input) changesIdentity() bool {
	return in.Name != nil || in.changesColor() || in.Hoist != nil || in.Mentionable != nil || in.AutoAssign != nil
}

type RoleEvent struct {
	ServerID string `json:"server_id"`
	Role     Role   `json:"role"`
}

type DeleteEvent struct {
	ServerID string `json:"server_id"`
	RoleID   string `json:"role_id"`
}

// ReorderEvent leva todos os cargos com as posições novas.
type ReorderEvent struct {
	ServerID string `json:"server_id"`
	Roles    []Role `json:"roles"`
}

type MemberRolesEvent struct {
	ServerID string   `json:"server_id"`
	UserID   string   `json:"user_id"`
	RoleIDs  []string `json:"role_ids"`
}
