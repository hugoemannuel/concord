package role

import (
	"context"
	"errors"
	"unicode/utf8"

	"gin-quickstart/backend/internal/permission"

	"github.com/jackc/pgx/v5"
)

// Cargo próprio de um bot instalado (roles.bot_id). Nasce com o bot, só ele usa
// e sai com ele; quem administra os cargos muda as permissões, a cor e a posição.

// inUseByBot: o cargo é de um bot que ainda está no servidor.
func inUseByBot(snap *permission.Snapshot, r Role) bool {
	return r.BotID != nil && snap.IsMember(*r.BotID)
}

// botRoleName corta o nome do bot no tamanho de um cargo, sem tomar o nome dos fixos.
func botRoleName(name string) string {
	if utf8.RuneCountInString(name) > maxNameLength {
		name = string([]rune(name)[:maxNameLength])
	}
	if !validName(name, false) {
		return "Bot"
	}
	return name
}

// CreateForBot cria o cargo do bot e o dá a ele, na transação da instalação. Um
// cargo que tenha sobrado de uma instalação antiga sai antes.
func (r *Repository) CreateForBot(ctx context.Context, tx pgx.Tx, serverID, botID, name string, perms int64) (Role, error) {
	if _, err := deleteBotRole(ctx, tx, serverID, botID); err != nil {
		return Role{}, err
	}
	created := Role{ServerID: serverID, Name: botRoleName(name), ColorStyle: StyleSolid, Permissions: perms, BotID: &botID}
	if err := insertRole(ctx, tx, &created); err != nil {
		return Role{}, err
	}
	_, err := tx.Exec(ctx, `INSERT INTO member_roles (server_id, user_id, role_id) VALUES ($1, $2, $3)`, serverID, botID, created.ID)
	return created, err
}

// RestoreForBot recria o cargo de um bot que está no servidor sem ele.
func (r *Repository) RestoreForBot(ctx context.Context, serverID, botID, name string, perms int64) (created Role, err error) {
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		created, err = r.CreateForBot(ctx, tx, serverID, botID, name, perms)
		return err
	})
	return created, err
}

// DropOverwrites apaga as regras de um cargo que já saiu do banco.
func (r *Repository) DropOverwrites(ctx context.Context, roleID string) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error { return deleteOverwrites(ctx, tx, roleID) })
}

// DeleteForBot apaga o cargo de um bot que saiu do servidor; "" se não havia ou se
// ele já voltou (instalado de novo enquanto a saída era tratada).
func (r *Repository) DeleteForBot(ctx context.Context, serverID, botID string) (roleID string, err error) {
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		var member bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM server_members WHERE server_id = $1 AND user_id = $2)`, serverID, botID).Scan(&member); err != nil || member {
			return err
		}
		roleID, err = deleteBotRole(ctx, tx, serverID, botID)
		return err
	})
	return roleID, err
}

func deleteBotRole(ctx context.Context, tx pgx.Tx, serverID, botID string) (string, error) {
	var id string
	err := tx.QueryRow(ctx, `DELETE FROM roles WHERE server_id = $1 AND bot_id = $2 RETURNING id::text`, serverID, botID).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return id, deleteOverwrites(ctx, tx, id)
}
