package server

import (
	"context"
	"fmt"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/permission"
)

// Leitura dos membros de um servidor (a lista e um membro só), com o estilo do
// nome e os cargos. A entrada de membros fica em member_repository.go.

// memberRoleIDsColumn: ids dos cargos do membro (alias "sm" de server_members).
const memberRoleIDsColumn = `COALESCE(
			(SELECT array_agg(mr.role_id::text) FROM member_roles mr WHERE mr.server_id = sm.server_id AND mr.user_id = sm.user_id),
			'{}'
		)`

// legacyRoleColumn: o campo "role" que os apps antigos leem — "admin" para o
// dono e para quem tem MANAGE_CHANNELS ou ADMINISTRATOR (por um cargo ou pelo
// @everyone).
var legacyRoleColumn = fmt.Sprintf(`CASE WHEN EXISTS (
				SELECT 1 FROM servers so WHERE so.id = sm.server_id AND so.owner_id = sm.user_id
			) OR EXISTS (
				SELECT 1 FROM roles r
				WHERE r.server_id = sm.server_id AND (r.permissions & %d) <> 0
				AND (r.is_default OR r.id IN (
					SELECT mr.role_id FROM member_roles mr WHERE mr.server_id = sm.server_id AND mr.user_id = sm.user_id
				))
			) THEN 'admin' ELSE 'member' END`, permission.ManageChannels|permission.Administrator)

// memberColumnsWith: avatar, estilo e faixa/moldura efetivos (sem perfil do
// servidor, os globais) mais os campos sobrescritos, na mesma consulta. role e
// roleIDs são as expressões do cargo antigo e dos ids dos cargos.
func memberColumnsWith(role, roleIDs string) string {
	return `
			sm.server_id,
			sm.user_id,
			u.username,
			u.display_name,
			` + memberprofile.AvatarExpr("smp", "u") + `,
			` + memberprofile.NameStyleExpr("smp", "u") + `,
			` + memberprofile.LookExpr("smp", "u") + `,
			u.is_bot,
			sm.nickname,
			` + role + `,
			` + roleIDs + `,
			sm.joined_at,
			sm.updated_at,
			` + memberprofile.OverridesExpr("smp", "u")
}

// findMemberSQL: um membro só ($1 = servidor, $2 = pessoa).
var findMemberSQL = `SELECT ` + memberColumnsWith(legacyRoleColumn, memberRoleIDsColumn) + memberFrom + `
		WHERE sm.server_id = $1 AND sm.user_id = $2`

// listMembersSQL: a lista inteira ($1 = servidor). Os cargos saem de uma leitura
// só, agrupada por pessoa: com as subconsultas do findMemberSQL eram três idas
// aos índices por membro (100 ms no servidor oficial, com 2.110 pessoas).
var listMembersSQL = fmt.Sprintf(`
		WITH admin_roles AS MATERIALIZED (
			SELECT id, is_default FROM roles WHERE server_id = $1 AND (permissions & %d) <> 0
		), held AS MATERIALIZED (
			SELECT mr.user_id, array_agg(mr.role_id::text) AS role_ids,
				bool_or(mr.role_id IN (SELECT id FROM admin_roles)) AS is_admin
			FROM member_roles mr WHERE mr.server_id = $1 GROUP BY mr.user_id
		), srv AS MATERIALIZED (
			SELECT owner_id, EXISTS (SELECT 1 FROM admin_roles WHERE is_default) AS all_admin FROM servers WHERE id = $1
		)
		SELECT `, permission.ManageChannels|permission.Administrator) +
	memberColumnsWith(
		`CASE WHEN srv.owner_id = sm.user_id OR srv.all_admin OR held.is_admin THEN 'admin' ELSE 'member' END`,
		`COALESCE(held.role_ids, '{}')`,
	) + memberFrom + `
		LEFT JOIN held ON held.user_id = sm.user_id
		CROSS JOIN srv
		WHERE sm.server_id = $1
		ORDER BY sm.joined_at`

const memberFrom = `
		FROM server_members sm
		JOIN users u ON u.id = sm.user_id
		LEFT JOIN server_member_profiles smp ON smp.server_id = sm.server_id AND smp.user_id = sm.user_id`

// ListMembers traz todos os membros. A lista pode ser a mesma de outro pedido
// (sharedMemberList): só leitura.
func (r *Repository) ListMembers(ctx context.Context, serverID string) ([]ServerMember, error) {
	return r.members.List(ctx, serverID)
}

func (r *Repository) readMembers(ctx context.Context, serverID string) ([]ServerMember, error) {
	rows, err := r.db.Query(ctx, listMembersSQL, serverID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []ServerMember
	for rows.Next() {
		var m ServerMember
		if err := rows.Scan(
			&m.ServerID,
			&m.UserID,
			&m.Username,
			&m.DisplayName,
			&m.AvatarURL,
			&m.NameStyle,
			&m.Look,
			&m.IsBot,
			&m.Nickname,
			&m.Role,
			&m.RoleIDs,
			&m.JoinedAt,
			&m.UpdatedAt,
			&m.MemberProfile,
		); err != nil {
			return nil, err
		}
		members = append(members, m)
	}

	// Prazo esgotado no meio da leitura não pode virar uma lista pela metade.
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if members == nil {
		members = []ServerMember{}
	}

	return members, nil
}

func (r *Repository) IsMember(ctx context.Context, serverID string, userID string) (bool, error) {
	var exists bool
	err := r.db.QueryRow(
		ctx,
		`SELECT EXISTS(SELECT 1 FROM server_members WHERE server_id = $1 AND user_id = $2)`,
		serverID,
		userID,
	).Scan(&exists)
	return exists, err
}

func (r *Repository) FindMemberByUserID(ctx context.Context, serverID string, userID string) (*ServerMember, error) {
	m := &ServerMember{}
	err := r.db.QueryRow(ctx, findMemberSQL, serverID, userID).Scan(
		&m.ServerID,
		&m.UserID,
		&m.Username,
		&m.DisplayName,
		&m.AvatarURL,
		&m.NameStyle,
		&m.Look,
		&m.IsBot,
		&m.Nickname,
		&m.Role,
		&m.RoleIDs,
		&m.JoinedAt,
		&m.UpdatedAt,
		&m.MemberProfile,
	)
	if err != nil {
		return nil, err
	}
	return m, nil
}
