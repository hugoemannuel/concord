package main

import (
	"context"
	"errors"
	"log"
	"slices"
	"time"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/moderacao"
	"gin-quickstart/backend/internal/platform/mailer"
	"gin-quickstart/backend/internal/report"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
)

// wireModeracao: avisar, limpar o perfil, suspender e banir a partir de uma
// denúncia (docs/adr/0132-aviso-e-punicao-pela-denuncia.md). Cada ação vai ao
// dono da regra; aqui ficam só os adaptadores.
func (a *app) wireModeracao(reports *report.Service) {
	team := admin.NewTeam(envList("TECH_TEAM_USER_IDS"))
	repository := moderacao.NewRepository(a.db)
	servers := server.ServerRepository(a.db)
	servers.SetPermissionCache(a.permissionService)
	service := moderacao.NewService(moderacao.Deps{
		Store:    repository,
		Reports:  moderacaoReports{reports},
		Accounts: a.authService,
		Bot:      salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService},
		Cleaner: moderacaoCleaner{app: a, members: memberprofile.NewService(memberprofile.NewRepository(a.db), a.permissionService,
			memberProfileEvents{members: servers, publisher: a.hub}, a.profileHandler)},
		Servers: moderacaoServers{ownership: server.NewOwnershipService(servers, a.hub), servers: a.serverService},
		Mail:    banMailer{users: a.userService, mailer: mailer.FromEnv()},
		Audit:   moderacaoAudit{admin.NewAuditLog(a.db)},
		Team:    team.Has,
	})
	direct := moderacao.NewDirect(moderacao.DirectDeps{
		Store:    repository,
		Accounts: a.authService,
		Mail:     banMailer{users: a.userService, mailer: mailer.FromEnv()},
		Audit:    moderacaoAudit{admin.NewAuditLog(a.db)},
		Team:     team.Has,
	})
	a.profileHandler.SetBanned(func(ctx context.Context, userID string) (bool, error) {
		p, err := repository.Active(ctx, userID)
		return p != nil && p.Kind == moderacao.Ban, err
	})
	reports.OnSalinhaResolved(func(ctx context.Context, rep *report.Report) {
		if rep.ReportedUserID != nil {
			service.ReportClosed(ctx, rep.ID, *rep.ReportedUserID)
		}
	})
	a.moderacao = service
	go service.Run(a.ctx)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		moderacao.Routes(api, moderacao.NewHandler(service), a.authMiddleware, admin.RequireTeam(team))
		moderacao.DirectRoutes(api, moderacao.NewDirectHandler(direct), a.authMiddleware)
	})
}

// activePunishment: o motivo e o prazo que o login mostra a quem está suspenso.
func (a *app) activePunishment(ctx context.Context, userID string) (any, error) {
	p, err := moderacao.NewRepository(a.db).Active(ctx, userID)
	if p == nil {
		return nil, err // nil puro: um *Punishment nulo dentro de any não é nil
	}
	return p, err
}

type moderacaoReports struct{ svc *report.Service }

// moderacaoErr: os erros da denúncia na língua da moderação.
func moderacaoErr(err error) error {
	switch {
	case errors.Is(err, report.ErrNotFound), errors.Is(err, report.ErrForbidden):
		return moderacao.ErrNotFound
	case errors.Is(err, report.ErrAlreadyResolved):
		return moderacao.ErrClosed
	case errors.Is(err, report.ErrAlreadyReported):
		return moderacao.ErrDuplicate
	}
	return err
}

func (r moderacaoReports) Find(ctx context.Context, id string) (moderacao.ReportInfo, error) {
	rep, err := r.svc.FindSalinha(ctx, id)
	if err != nil {
		return moderacao.ReportInfo{}, moderacaoErr(err)
	}
	info := moderacao.ReportInfo{ID: rep.ID, Open: rep.Status == report.StatusOpen, OfServer: rep.TargetType == report.TargetServer}
	if rep.ReportedUserID != nil {
		info.TargetID = *rep.ReportedUserID
	}
	if rep.TargetType == report.TargetProfile && rep.ServerID != nil {
		info.ServerID = *rep.ServerID
	}
	return info, nil
}

func (r moderacaoReports) Close(ctx context.Context, actorID, id, note string) error {
	_, err := r.svc.CloseSalinha(ctx, actorID, id, report.ResolveInput{Action: report.StatusResolved, Note: note})
	return moderacaoErr(err)
}

func (r moderacaoReports) Reopen(ctx context.Context, actorID, id string) error {
	return moderacaoErr(r.svc.ReopenSalinha(ctx, actorID, id))
}

func (r moderacaoReports) Changed() { r.svc.SalinhaChanged() }

// banMailer: só escreve para e-mail confirmado (endereço não confirmado pode
// ser de outra pessoa), em segundo plano.
type banMailer struct {
	users  *user.Service
	mailer mailer.Mailer
}

const banMailTimeout = 45 * time.Second

func (m banMailer) SendBan(userID, reason, servers string) {
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), banMailTimeout)
		defer cancel()
		if err := m.send(ctx, userID, reason, servers); err != nil {
			log.Printf("[moderacao] e-mail de banimento para %s: %v", userID, err)
		}
	}()
}

func (m banMailer) send(ctx context.Context, userID, reason, servers string) error {
	u, err := m.users.FindByID(ctx, userID)
	if err != nil || u.EmailVerifiedAt == nil {
		return err
	}
	msg, err := mailer.AccountBanned(u.Email, u.DisplayName, reason, servers)
	if err != nil {
		return err
	}
	return m.mailer.Send(ctx, msg)
}

type moderacaoServers struct {
	ownership *server.OwnershipService
	servers   *server.Service
}

func (s moderacaoServers) Transfer(ctx context.Context, serverID, fromID, toID string) error {
	_, err := s.ownership.Transfer(ctx, serverID, fromID, toID)
	return err
}

func (s moderacaoServers) Delete(ctx context.Context, serverID string) error {
	return s.servers.Delete(ctx, serverID)
}

type moderacaoAudit struct{ log *admin.AuditLog }

func (l moderacaoAudit) Record(ctx context.Context, actorID, action, targetID string, detail map[string]any) error {
	return l.log.Record(ctx, admin.Entry{ActorID: actorID, Action: action, TargetType: admin.TargetUser, TargetID: targetID, Detail: detail})
}

// moderacaoCleaner tira itens do perfil global, da frase do digitando e, se a
// denúncia veio de um servidor, do perfil da pessoa naquele servidor.
type moderacaoCleaner struct {
	app     *app
	members *memberprofile.Service
}

func (m moderacaoCleaner) Clean(ctx context.Context, userID, serverID string, items []string) error {
	has := func(item string) bool { return slices.Contains(items, item) }
	err := m.app.profileHandler.CleanProfile(ctx, userID, user.Cleanup{
		Avatar: has(moderacao.ItemAvatar), Banner: has(moderacao.ItemBanner),
		Bio: has(moderacao.ItemBio), StatusText: has(moderacao.ItemStatus),
	})
	if err != nil {
		return err
	}
	if has(moderacao.ItemTyping) {
		if _, err := m.app.typingService.ClearPhrase(ctx, userID); err != nil {
			return err
		}
	}
	if serverID == "" {
		return nil
	}
	return ignoreNotMember(m.cleanMember(ctx, serverID, userID, has))
}

func (m moderacaoCleaner) cleanMember(ctx context.Context, serverID, userID string, has func(string) bool) error {
	for item, kind := range map[string]memberprofile.MediaKind{moderacao.ItemAvatar: memberprofile.MediaAvatar, moderacao.ItemBanner: memberprofile.MediaBanner} {
		if !has(item) {
			continue
		}
		_, old, err := m.members.SetMedia(ctx, serverID, userID, kind, nil)
		if err != nil {
			return err
		}
		m.app.profileHandler.RemoveMediaURL(old)
	}
	// Set sem valor: volta a herdar o global, que já foi limpo.
	_, err := m.members.Update(ctx, serverID, userID, memberprofile.Patch{
		Bio:        memberprofile.Field[string]{Set: has(moderacao.ItemBio)},
		StatusText: memberprofile.Field[string]{Set: has(moderacao.ItemStatus)},
	})
	return err
}
