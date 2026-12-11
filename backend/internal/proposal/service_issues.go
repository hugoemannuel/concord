package proposal

import (
	"context"
	"errors"
	"log"
	"time"
)

// createMissingIssues abre as issues que faltam; false se o limite da API
// acabou (o resto espera o reset, no próximo Tick).
func (s *Service) createMissingIssues(ctx context.Context) bool {
	if s.issues == nil {
		return false
	}
	pending, err := s.store.WithoutIssue(ctx)
	if err != nil {
		log.Printf("[proposal] list without issue: %v", err)
		return true
	}
	for _, p := range pending {
		if !s.ensureIssue(ctx, p) {
			return false
		}
	}
	return true
}

// ensureIssue abre a issue do card se ainda não tem. Falha (sem token ou erro
// do GitHub) só é registrada: o Tick tenta de novo, o card já está movido.
// false = limite da API esgotado (pare a fila).
func (s *Service) ensureIssue(ctx context.Context, p Proposal) bool {
	if s.issues == nil || p.GithubIssueURL != nil {
		return true
	}
	// A discussão do card vai no corpo da issue; sem ela, abre a issue mesmo assim.
	if comments, err := s.store.ListComments(ctx, p.ID); err != nil {
		log.Printf("[proposal] list comments for issue %s: %v", p.ID, err)
	} else {
		p.Comments = comments
	}
	number, url, err := s.issues.CreateIssue(ctx, p)
	if err != nil {
		return s.githubFailed("create issue for "+p.ID, err)
	}
	if err := s.store.SetIssue(ctx, p.ID, number, url); err != nil {
		log.Printf("[proposal] save issue for %s: %v", p.ID, err)
		return true
	}
	// Os que foram no corpo não viram comentário da issue; o resto, sim.
	s.markMirrored(ctx, commentIDs(issueBodyComments(p.Comments)))
	s.publish("proposal:update", p.ID)
	return true
}

// githubFailed registra a falha; o limite da API é logado uma vez por bloqueio
// e devolve false (espere o reset).
func (s *Service) githubFailed(what string, err error) bool {
	var limited *RateLimitError
	if errors.As(err, &limited) {
		if !limited.Until.Equal(s.githubBlockedLogged) {
			s.githubBlockedLogged = limited.Until
			log.Printf("[proposal] limite da API do GitHub: continua às %s", limited.Until.Format(time.RFC3339))
		}
		return false
	}
	log.Printf("[proposal] %s: %v", what, err)
	return true
}

// syncIssues deixa as issues como os cards pedem, até o limite da API acabar.
func (s *Service) syncIssues(ctx context.Context) {
	if _, ok := s.issues.(IssueUpdater); !ok {
		return
	}
	pending, err := s.store.NeedingIssueSync(ctx)
	if err != nil {
		log.Printf("[proposal] list issues to sync: %v", err)
		return
	}
	for _, p := range pending {
		if !s.applyIssue(ctx, p) {
			return
		}
	}
}

// syncIssue tenta na hora depois de mover o card (o Tick refaz se falhar).
func (s *Service) syncIssue(ctx context.Context, id string) {
	if _, ok := s.issues.(IssueUpdater); !ok {
		return
	}
	if p, err := s.store.Get(ctx, id, nil); err == nil {
		s.applyIssue(ctx, *p)
	}
}

// applyIssue aplica estado e assignee na issue do card; false = limite da API.
func (s *Service) applyIssue(ctx context.Context, p Proposal) bool {
	updater, ok := s.issues.(IssueUpdater)
	if !ok || p.GithubIssueNumber == nil || p.IssueInSync() {
		return true
	}
	state := p.WantedIssueState()
	applied, err := updater.UpdateIssue(ctx, *p.GithubIssueNumber, state, p.AssigneeGithub)
	if err != nil {
		return s.githubFailed("sync issue for "+p.ID, err)
	}
	if !applied && p.AssigneeGithub != nil {
		// Login recusado pelo GitHub: grava como aplicado para não insistir.
		log.Printf("[proposal] o GitHub recusou %q como assignee da issue #%d", *p.AssigneeGithub, *p.GithubIssueNumber)
	}
	if err := s.store.SetIssueSynced(ctx, p.ID, state, p.AssigneeGithub); err != nil {
		log.Printf("[proposal] save issue sync for %s: %v", p.ID, err)
	}
	return true
}
