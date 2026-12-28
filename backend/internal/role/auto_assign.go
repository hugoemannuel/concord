package role

import (
	"context"

	"gin-quickstart/backend/internal/permission"

	"github.com/jackc/pgx/v5"
)

// checkAutoAssign garante que apenas dono/Administrador alteram auto_assign,
// que cargos fixos/de bot nunca recebem a flag e que auto_assign é mutuamente
// exclusivo com a permissão ADMINISTRATOR.
func checkAutoAssign(snap *permission.Snapshot, actorID string, actorPerms int64, current Role, in Input, nextPerms int64) error {
	if err := checkAutoAssignToggle(snap, actorID, actorPerms, current, in); err != nil {
		return err
	}
	nextAuto := current.AutoAssign
	if in.AutoAssign != nil {
		nextAuto = *in.AutoAssign
	}
	if nextAuto && permission.Has(nextPerms, permission.Administrator) {
		return ErrAutoAssignAdminRole
	}
	return nil
}

func checkAutoAssignToggle(snap *permission.Snapshot, actorID string, actorPerms int64, current Role, in Input) error {
	if in.AutoAssign == nil || *in.AutoAssign == current.AutoAssign {
		return nil
	}
	if current.IsDefault {
		return ErrEveryoneRole
	}
	if current.IsSystem {
		return ErrBotRole
	}
	if current.BotID != nil {
		return ErrManagedRole
	}
	if !snap.IsOwner(actorID) && !permission.Has(actorPerms, permission.Administrator) {
		return ErrAutoAssignAdminOnly
	}
	return nil
}

func nextPermissions(current int64, in Input) int64 {
	if in.Permissions == nil {
		return current
	}
	return permission.Normalize(*in.Permissions)
}

// AssignAutoRoles roda na transação de entrada do membro (server.Service.AddJoinStep)
// e atribui os cargos marcados como automáticos. Bots e cargos com Administrador,
// fixos ou de bot são sempre ignorados como defesa em profundidade.
func (r *Repository) AssignAutoRoles(ctx context.Context, tx pgx.Tx, serverID, userID string) error {
	_, err := tx.Exec(
		ctx,
		`INSERT INTO member_roles (server_id, user_id, role_id)
		 SELECT $1, u.id, r.id
		 FROM roles r
		 JOIN users u ON u.id = $2 AND NOT u.is_bot
		 WHERE r.server_id = $1
		   AND r.auto_assign = TRUE
		   AND NOT r.is_default
		   AND NOT r.is_system
		   AND r.bot_id IS NULL
		   AND (r.permissions & $3) = 0
		 ON CONFLICT DO NOTHING`,
		serverID, userID, permission.Administrator,
	)
	return err
}
