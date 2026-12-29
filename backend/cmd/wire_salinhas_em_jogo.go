package main

import (
	"context"
	"time"

	"gin-quickstart/backend/internal/admin"
	"gin-quickstart/backend/internal/bot"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/salinhasemjogo"
	"gin-quickstart/backend/internal/server"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgxpool"
)

// salinhasSweepEvery: de quanto em quanto tempo as partidas vencidas são encerradas.
const salinhasSweepEvery = time.Minute

// wireSalinhasEmJogo: vagas e duelos entre servidores (#829). Vem depois dos
// visitantes: quem pega lugar entra como visitante na call (ADR 0106).
func (a *app) wireSalinhasEmJogo() {
	members := server.ServerRepository(a.db)
	members.SetPermissionCache(a.permissionService)
	svc := salinhasemjogo.NewService(salinhasemjogo.NewRepository(a.db), salinhasemjogo.Deps{
		Members:  members,
		Perms:    a.permissionService,
		Channels: a.channelService,
		Access:   a.guestService,
		Notify:   salinhaBotNotifier{conversations: a.conversationService, messages: a.messageService},
		Pub:      a.hub,
		Post:     salinhasPoster{messages: a.messageService},
	})
	go svc.RunSweeper(a.ctx, salinhasSweepEvery)
	handler := salinhasemjogo.NewHandler(svc)
	adminSvc := salinhasemjogo.NewAdminService(
		salinhasemjogo.NewAdminRepository(a.db),
		svc,
		salinhasPostRemover{db: a.db, hub: a.hub},
		admin.NewAuditLog(a.db),
	)
	adminHandler := salinhasemjogo.NewAdminHandler(adminSvc)
	requireTeam := admin.RequireTeam(admin.NewTeam(envList("TECH_TEAM_USER_IDS")))
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		salinhasemjogo.Routes(api, handler, a.authMiddleware)
		salinhasemjogo.AdminRoutes(api, adminHandler, a.authMiddleware, requireTeam)
	})
}

// salinhasPoster: o Salinha Bot postando a partida num canal de texto (o app
// desenha o cartão com "Tô dentro" a partir do link). Com @all, notifica o
// servidor inteiro, como os alertas.
type salinhasPoster struct {
	messages *message.Service
}

func (p salinhasPoster) PostNotice(ctx context.Context, channelID, text string, mentionAll bool) error {
	_, err := p.messages.PostSystemNotice(ctx, message.SystemNotice{
		ChannelID: channelID, AuthorID: bot.SalinhaBotID, Content: text, Kind: salinhasemjogo.PostKind, MentionAll: mentionAll,
	})
	return err
}

// salinhasPostRemover: conta e apaga os posts do Salinha Bot nos canais para
// moderação pelo painel do time, emitindo message:delete para os apps abertos.
type salinhasPostRemover struct {
	db  *pgxpool.Pool
	hub interface {
		PublishMessageDelete(event message.DeleteEvent)
	}
}

func (r salinhasPostRemover) CountPosts(ctx context.Context, matchID string) (int, error) {
	var n int
	pattern := "%" + salinhasemjogo.MatchPath + matchID + "%"
	err := r.db.QueryRow(ctx, `
		SELECT count(*) FROM messages
		WHERE system_kind = $1 AND author_id = $2 AND content LIKE $3`,
		salinhasemjogo.PostKind, bot.SalinhaBotID, pattern,
	).Scan(&n)
	return n, err
}

type deletedBotPost struct {
	id, channelID, serverID string
}

type messageDeletePublisher interface {
	PublishMessageDelete(event message.DeleteEvent)
}

func (r salinhasPostRemover) DeletePosts(ctx context.Context, matchID string) (int, error) {
	pattern := "%" + salinhasemjogo.MatchPath + matchID + "%"
	rows, err := r.db.Query(ctx, `
		DELETE FROM messages m
		USING channels ch
		WHERE m.channel_id = ch.id
		  AND m.system_kind = $1
		  AND m.author_id = $2
		  AND m.content LIKE $3
		RETURNING m.id, m.channel_id, ch.server_id`,
		salinhasemjogo.PostKind, bot.SalinhaBotID, pattern,
	)
	if err != nil {
		return 0, err
	}
	defer rows.Close()
	deleted, err := collectDeletedPosts(rows)
	if err != nil {
		return len(deleted), err
	}
	emitDeletedPosts(r.hub, deleted)
	return len(deleted), nil
}

func collectDeletedPosts(rows interface {
	Next() bool
	Scan(dest ...any) error
	Err() error
}) ([]deletedBotPost, error) {
	var deleted []deletedBotPost
	for rows.Next() {
		var d deletedBotPost
		if err := rows.Scan(&d.id, &d.channelID, &d.serverID); err != nil {
			return deleted, err
		}
		deleted = append(deleted, d)
	}
	return deleted, rows.Err()
}

func emitDeletedPosts(hub messageDeletePublisher, deleted []deletedBotPost) {
	for _, d := range deleted {
		chID := d.channelID
		hub.PublishMessageDelete(message.DeleteEvent{ChannelID: &chID, ServerID: d.serverID, MessageID: d.id})
	}
}
