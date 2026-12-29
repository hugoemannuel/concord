package salinhasemjogo

import (
	"context"
	"log"
	"strings"
	"unicode/utf8"

	"gin-quickstart/backend/internal/admin"
)

// CancelMatch permite que o painel do time cancele uma partida aberta reutilizando
// o fluxo padrão (encerra acessos de visitante, avisa por DM e por websocket).
func (s *Service) CancelMatch(ctx context.Context, m *Match, actorID string) error {
	return s.cancel(ctx, m, actorID)
}

// AdminService concentra a moderação de partidas do Salinhas em Jogo pelo painel do time.
type AdminService struct {
	store     adminStore
	canceller MatchCanceller
	posts     PostRemover
	audit     AuditRecorder
}

func NewAdminService(store adminStore, canceller MatchCanceller, posts PostRemover, audit AuditRecorder) *AdminService {
	return &AdminService{store: store, canceller: canceller, posts: posts, audit: audit}
}

// List devolve a página de partidas segundo os filtros do painel.
func (a *AdminService) List(ctx context.Context, f AdminFilter) (AdminMatchPage, error) {
	return a.store.AdminList(ctx, normalizeAdminFilter(f))
}

// Detail devolve a partida, os participantes e quantos avisos do bot existem nos canais.
func (a *AdminService) Detail(ctx context.Context, id string) (AdminMatchDetail, error) {
	detail, err := a.store.AdminDetail(ctx, id)
	if err != nil {
		return AdminMatchDetail{}, err
	}
	if a.posts != nil {
		count, err := a.posts.CountPosts(ctx, id)
		if err != nil {
			log.Printf("[salinhas] contar posts de %s: %v", id, err)
		} else {
			detail.PostCount = count
		}
	}
	return detail, nil
}

// Cancel cancela uma partida aberta com motivo obrigatório e, opcionalmente, apaga os posts do bot.
func (a *AdminService) Cancel(ctx context.Context, actorID, id, rawReason string, deletePosts bool) (AdminActionResult, error) {
	reason, err := cleanReason(rawReason)
	if err != nil {
		return AdminActionResult{}, err
	}
	m, _, err := a.store.Get(ctx, id)
	if err != nil {
		return AdminActionResult{}, err
	}
	if m.Status != statusOpen {
		return AdminActionResult{}, ErrGone
	}
	if err := a.canceller.CancelMatch(ctx, m, actorID); err != nil {
		return AdminActionResult{}, err
	}
	deleted := 0
	if deletePosts {
		deleted = a.deletePosts(ctx, id)
	}
	a.record(ctx, actorID, id, ActionAdminCancel, m, reason, deleted)
	return AdminActionResult{Changed: true, PostsDeleted: deleted}, nil
}

// Delete cancela a partida (se estiver aberta), apaga os posts do bot nos canais e remove o registro.
func (a *AdminService) Delete(ctx context.Context, actorID, id, rawReason string) (AdminActionResult, error) {
	reason, err := cleanReason(rawReason)
	if err != nil {
		return AdminActionResult{}, err
	}
	m, _, err := a.store.Get(ctx, id)
	if err != nil {
		return AdminActionResult{}, err
	}
	if m.Status == statusOpen {
		if err := a.canceller.CancelMatch(ctx, m, actorID); err != nil {
			return AdminActionResult{}, err
		}
	}
	deleted := a.deletePosts(ctx, id)
	if err := a.store.DeleteMatch(ctx, id); err != nil {
		return AdminActionResult{}, err
	}
	a.record(ctx, actorID, id, ActionAdminDelete, m, reason, deleted)
	return AdminActionResult{Changed: true, PostsDeleted: deleted}, nil
}

func (a *AdminService) deletePosts(ctx context.Context, matchID string) int {
	if a.posts == nil {
		return 0
	}
	n, err := a.posts.DeletePosts(ctx, matchID)
	if err != nil {
		log.Printf("[salinhas] apagar posts de %s: %v", matchID, err)
		return 0
	}
	return n
}

func (a *AdminService) record(ctx context.Context, actorID, id, action string, m *Match, reason string, postsDeleted int) {
	if a.audit == nil {
		return
	}
	serverName, _ := a.store.ServerName(ctx, m.ServerID)
	detail := map[string]any{
		"nome":           m.Game,
		"tipo":           string(m.Kind),
		"servidor":       serverName,
		"motivo":         reason,
		"posts_apagados": postsDeleted,
	}
	if err := a.audit.Record(ctx, admin.Entry{
		ActorID:    actorID,
		Action:     action,
		TargetType: TargetMatch,
		TargetID:   id,
		Detail:     detail,
	}); err != nil {
		log.Printf("[salinhas] auditoria %s %s: %v", action, id, err)
	}
}

func cleanReason(raw string) (string, error) {
	r := strings.TrimSpace(raw)
	n := utf8.RuneCountInString(r)
	if n == 0 || n > MaxModerationReason {
		return "", ErrInvalidReason
	}
	return r, nil
}

func normalizeAdminFilter(f AdminFilter) AdminFilter {
	f.Query = strings.TrimSpace(f.Query)
	if utf8.RuneCountInString(f.Query) > maxAdminSearchLen {
		f.Query = string([]rune(f.Query)[:maxAdminSearchLen])
	}
	if f.Status != statusOpen && f.Status != statusCancelled && f.Status != statusEnded {
		f.Status = ""
	}
	if f.Kind != string(KindVagas) && f.Kind != string(KindDuelo) {
		f.Kind = ""
	}
	if f.Page < 1 {
		f.Page = 1
	}
	if f.Page > maxAdminPage {
		f.Page = maxAdminPage
	}
	return f
}
