package role

import (
	"context"
	"errors"

	"gin-quickstart/backend/internal/permission"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Repository struct {
	db *pgxpool.Pool
}

func RoleRepository(db *pgxpool.Pool) *Repository {
	return &Repository{db: db}
}

const columns = `id, server_id, name, color, color_style, color_secondary, icon_url, icon_emoji, position, permissions, hoist, is_default, is_system, bot_id::text, mentionable, auto_assign, created_at, updated_at`

func scan(row pgx.Row, r *Role) error {
	return row.Scan(&r.ID, &r.ServerID, &r.Name, &r.Color, &r.ColorStyle, &r.ColorSecondary, &r.IconURL, &r.IconEmoji, &r.Position, &r.Permissions, &r.Hoist, &r.IsDefault, &r.IsSystem, &r.BotID, &r.Mentionable, &r.AutoAssign, &r.CreatedAt, &r.UpdatedAt)
}

// List: cargos do servidor, do mais alto para o mais baixo (@everyone por último).
func (r *Repository) List(ctx context.Context, serverID string) ([]Role, error) {
	rows, err := r.db.Query(ctx, `SELECT `+columns+` FROM roles WHERE server_id = $1 ORDER BY position DESC, created_at`, serverID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	roles := []Role{}
	for rows.Next() {
		var role Role
		if err := scan(rows, &role); err != nil {
			return nil, err
		}
		roles = append(roles, role)
	}
	return roles, rows.Err()
}

// CreateDefaults cria os cargos fixos de um servidor novo: o @everyone e o
// cargo de sistema Bots. Não há cargo de dono nem Moderador padrão: o dono
// manda por ser o dono (owner_id) e os outros cargos o servidor cria.
func (r *Repository) CreateDefaults(ctx context.Context, serverID string) error {
	_, err := r.db.Exec(
		ctx,
		`
		INSERT INTO roles (server_id, name, position, permissions, is_default, is_system, hoist)
		VALUES
			($1, $2, 0, $3, TRUE, FALSE, FALSE),
			($1, $4, 1, 0, FALSE, TRUE, TRUE)
		`,
		serverID,
		permission.EveryoneName,
		permission.DefaultEveryone,
		permission.BotsRoleName,
	)
	return err
}

// Create insere o cargo logo acima dos cargos fixos (@everyone e Bots), subindo os demais.
func (r *Repository) Create(ctx context.Context, role *Role) error {
	return pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error { return insertRole(ctx, tx, role) })
}

func insertRole(ctx context.Context, tx pgx.Tx, role *Role) error {
	if _, err := tx.Exec(ctx, `UPDATE roles SET position = position + 1 WHERE server_id = $1 AND NOT is_default AND NOT is_system`, role.ServerID); err != nil {
		return err
	}
	return scan(tx.QueryRow(
		ctx,
		`
		INSERT INTO roles (server_id, name, color, position, permissions, hoist, mentionable, auto_assign, color_style, color_secondary, bot_id)
		VALUES (
			$1,
			$2,
			$3,
			(SELECT COALESCE(MAX(position) + 1, 1) FROM roles WHERE server_id = $1 AND (is_default OR is_system)),
			$4,
			$5,
			$6,
			$7,
			$8,
			$9,
			$10
		)
		RETURNING `+columns,
		role.ServerID, role.Name, role.Color, role.Permissions, role.Hoist, role.Mentionable, role.AutoAssign, role.ColorStyle, role.ColorSecondary, role.BotID,
	), role)
}

func (r *Repository) Update(ctx context.Context, role *Role) error {
	return scan(r.db.QueryRow(
		ctx,
		`
		UPDATE roles SET name = $3, color = $4, permissions = $5, hoist = $6, mentionable = $7, auto_assign = $8, color_style = $9, color_secondary = $10, updated_at = NOW()
		WHERE id = $1 AND server_id = $2
		RETURNING `+columns,
		role.ID, role.ServerID, role.Name, role.Color, role.Permissions, role.Hoist, role.Mentionable, role.AutoAssign, role.ColorStyle, role.ColorSecondary,
	), role)
}

// Delete apaga o cargo (member_roles vai junto pelo cascade) e as
// sobrescritas de canal que apontavam para ele. Devolve a imagem do ícone que
// ele tinha, para quem chama apagar o arquivo.
func (r *Repository) Delete(ctx context.Context, serverID, roleID string) (icon *string, err error) {
	err = pgx.BeginFunc(ctx, r.db, func(tx pgx.Tx) error {
		row := tx.QueryRow(ctx, `DELETE FROM roles WHERE id = $1 AND server_id = $2 AND NOT is_default AND NOT is_system RETURNING icon_url`, roleID, serverID)
		if err := row.Scan(&icon); err != nil {
			return notFound(err)
		}
		return deleteOverwrites(ctx, tx, roleID)
	})
	return icon, err
}

// deleteOverwrites apaga as regras do cargo nos canais e nas categorias.
func deleteOverwrites(ctx context.Context, tx pgx.Tx, roleID string) error {
	if _, err := tx.Exec(ctx, `DELETE FROM channel_overwrites WHERE target_type = 'role' AND target_id = $1`, roleID); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `DELETE FROM category_overwrites WHERE target_type = 'role' AND target_id = $1`, roleID)
	return err
}

// notFound troca o "nenhuma linha" do pgx pelo erro do domínio.
func notFound(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrRoleNotFound
	}
	return err
}

// SetPositions grava as posições novas (roleID -> posição) numa transação.
func (r *Repository) SetPositions(ctx context.Context, serverID string, positions map[string]int) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	for id, pos := range positions {
		if _, err := tx.Exec(ctx, `UPDATE roles SET position = $3, updated_at = NOW() WHERE id = $1 AND server_id = $2 AND NOT is_default AND NOT is_system`, id, serverID, pos); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (r *Repository) AddMemberRole(ctx context.Context, serverID, userID, roleID string) error {
	_, err := r.db.Exec(
		ctx,
		`INSERT INTO member_roles (server_id, user_id, role_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
		serverID, userID, roleID,
	)
	return err
}

func (r *Repository) RemoveMemberRole(ctx context.Context, serverID, userID, roleID string) error {
	_, err := r.db.Exec(ctx, `DELETE FROM member_roles WHERE server_id = $1 AND user_id = $2 AND role_id = $3`, serverID, userID, roleID)
	return err
}

// MemberRoleIDs: ids dos cargos do membro.
func (r *Repository) MemberRoleIDs(ctx context.Context, serverID, userID string) ([]string, error) {
	rows, err := r.db.Query(ctx, `SELECT role_id::text FROM member_roles WHERE server_id = $1 AND user_id = $2`, serverID, userID)
	if err != nil {
		return nil, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if errors.Is(err, pgx.ErrNoRows) || ids == nil {
		return []string{}, nil
	}
	return ids, err
}
