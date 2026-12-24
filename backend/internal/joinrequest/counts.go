package joinrequest

import (
	"context"
	"fmt"
	"net/http"

	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"

	"github.com/gin-gonic/gin"
)

// CountPending: quantos pedidos esperam resposta em cada servidor de que userID
// é membro (só os que têm algum). Quem chama confere a permissão.
func (r *Repository) CountPending(ctx context.Context, userID string) (map[string]int, error) {
	rows, err := r.db.Query(ctx, `
		SELECT j.server_id::text, count(*)
		FROM server_join_requests j
		JOIN server_members m ON m.server_id = j.server_id AND m.user_id = $1
		WHERE j.status = 'pending'
		GROUP BY j.server_id`, userID)
	if err != nil {
		return nil, fmt.Errorf("contar pedidos pendentes: %w", err)
	}
	defer rows.Close()
	out := map[string]int{}
	for rows.Next() {
		var id string
		var n int
		if err := rows.Scan(&id, &n); err != nil {
			return nil, fmt.Errorf("contar pedidos pendentes: %w", err)
		}
		out[id] = n
	}
	return out, rows.Err()
}

// CountPending: ver Repository.CountPending.
func (s *Service) CountPending(ctx context.Context, userID string) (map[string]int, error) {
	return s.store.CountPending(ctx, userID)
}

// Counts: GET /join-requests/counts. {servidor: pendentes}, só dos servidores em
// que a pessoa tem Gerenciar servidor (o selo na barra de servidores).
func (h *Handler) Counts(c *gin.Context) {
	userID, _ := authctx.UserID(c)
	counts, err := h.svc.CountPending(c.Request.Context(), userID)
	for serverID := range counts {
		if err != nil {
			break
		}
		denied := h.perms.Require(c.Request.Context(), serverID, userID, permission.ManageServer)
		if denied == nil {
			continue
		}
		if _, _, known := permission.HTTPError(denied); !known {
			err = denied
		}
		delete(counts, serverID)
	}
	respond(c, http.StatusOK, counts, err)
}
