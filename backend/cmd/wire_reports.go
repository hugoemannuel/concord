package main

import (
	"context"
	"errors"
	"log"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/report"
	"gin-quickstart/backend/internal/richmessage"
	"gin-quickstart/backend/internal/server"
	"gin-quickstart/backend/internal/user"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

func (a *app) wireReports() {
	msgs := reportMessages{db: a.db, repo: message.MessageRepository(a.db)}
	chans := reportChannels{app: a}
	users := reportUsers{app: a}
	members := reportMembers{
		servers:  server.ServerRepository(a.db),
		profiles: memberprofile.NewRepository(a.db),
	}
	perms := reportPerms{svc: a.permissionService}
	svc := report.NewService(
		report.NewRepository(a.db),
		msgs,
		chans,
		a.conversationRepository,
		users,
		members,
		perms,
		a.audit,
		a.hub,
		envList("TECH_TEAM_USER_IDS"),
	)
	svc.SetServers(a.reportServers())
	a.wireModeracao(svc)
	handler := report.NewHandler(svc)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		report.Routes(api, handler, a.authMiddleware)
	})
}

func notFoundOrErr(err error) error {
	if errors.Is(err, pgx.ErrNoRows) {
		return report.ErrNotFound
	}
	return err
}

type reportMessages struct {
	db   *pgxpool.Pool
	repo *message.Repository
}

func (m reportMessages) FindByID(ctx context.Context, id string) (*report.MessageData, error) {
	msg, err := m.repo.FindByID(ctx, id)
	if err := notFoundOrErr(err); err != nil {
		return nil, err
	}
	attachments, err := m.loadAttachments(ctx, id)
	if err != nil {
		return nil, err
	}
	return toMessageData(msg, attachments), nil
}

func toMessageData(msg *message.Message, attachments []report.AttachmentSnapshot) *report.MessageData {
	out := &report.MessageData{
		ID:             msg.ID,
		AuthorID:       msg.AuthorID,
		ChannelID:      msg.ChannelID,
		ConversationID: msg.ConversationID,
		Content:        reportedText(msg),
		SystemKind:     msg.SystemKind,
		Attachments:    attachments,
		GifURL:         msg.GifURL,
		Forwarded:      msg.ForwardedFrom != nil,
		CreatedAt:      msg.CreatedAt,
	}
	if msg.Author != nil {
		out.AuthorName = msg.Author.DisplayName
		out.AuthorUser = msg.Author.Username
		out.AuthorAvatar = msg.Author.AvatarURL
	}
	if msg.Sticker != nil {
		out.StickerName = &msg.Sticker.Name
	}
	if msg.Poll != nil {
		out.PollQuestion = &msg.Poll.Question
	}
	return out
}

// reportedText: o texto que a denúncia guarda. O embed de um bot também é texto que
// a pessoa leu.
func reportedText(msg *message.Message) string {
	embeds := richmessage.PlainText(msg.Embeds)
	switch {
	case embeds == "":
		return msg.Content
	case msg.Content == "" || msg.ContentIsFallback:
		return embeds
	}
	return msg.Content + "\n" + embeds
}

func (m reportMessages) loadAttachments(ctx context.Context, messageID string) ([]report.AttachmentSnapshot, error) {
	rows, err := m.db.Query(ctx, `
		SELECT id, kind, content_type, filename, size_bytes
		FROM message_attachments
		WHERE message_id = $1 AND view_once_gone_at IS NULL
		ORDER BY created_at ASC`, messageID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (report.AttachmentSnapshot, error) {
		var a report.AttachmentSnapshot
		err := row.Scan(&a.ID, &a.Kind, &a.ContentType, &a.Filename, &a.SizeBytes)
		return a, err
	})
}

type reportChannels struct{ app *app }

func (c reportChannels) FindChannelInfo(ctx context.Context, channelID string) (string, string, error) {
	ch, err := c.app.channelRepository.FindByID(ctx, channelID)
	if err := notFoundOrErr(err); err != nil {
		return "", "", err
	}
	return ch.ServerID, ch.Name, nil
}

type reportUsers struct{ app *app }

func (u reportUsers) FindActivePublic(ctx context.Context, userID string) (*report.UserData, error) {
	usr, err := u.app.userRepository.FindByID(ctx, userID)
	if err := notFoundOrErr(err); err != nil {
		return nil, err
	}
	data, err := activeUserData(usr)
	if err != nil {
		return nil, err
	}
	data.TypingText = evidencePhrase(ctx, u.app.typingService, userID)
	return data, nil
}

// evidencePhrase: a frase do "digitando" para a evidência. Se a leitura falhar,
// a denúncia segue sem ela: não pode deixar de ser enviada por isso.
func evidencePhrase(ctx context.Context, phrases interface {
	Phrase(ctx context.Context, userID string) (string, error)
}, userID string) string {
	phrase, err := phrases.Phrase(ctx, userID)
	if err != nil {
		log.Printf("[denúncia] frase do digitando de %s: %v", userID, err)
		return ""
	}
	return phrase
}

func activeUserData(usr *user.User) (*report.UserData, error) {
	if !usr.Active {
		return nil, report.ErrNotFound
	}
	return toUserData(usr), nil
}

func toUserData(usr *user.User) *report.UserData {
	links := make([]string, 0, len(usr.Links))
	for _, l := range usr.Links {
		links = append(links, l.URL)
	}
	return &report.UserData{
		ID:          usr.ID,
		Username:    usr.Username,
		DisplayName: usr.DisplayName,
		AvatarURL:   usr.AvatarURL,
		BannerURL:   usr.BannerURL,
		BannerColor: usr.BannerColor,
		Pronouns:    usr.Pronouns,
		Bio:         usr.Bio,
		StatusText:  usr.StatusText,
		NoteMusic:   (*report.NoteMusic)(usr.NoteMusic),
		Links:       links,
	}
}

type reportMembers struct {
	servers  *server.Repository
	profiles *memberprofile.Repository
}

func (m reportMembers) IsMember(ctx context.Context, serverID, userID string) (bool, error) {
	return m.servers.IsMember(ctx, serverID, userID)
}

func (m reportMembers) ServerName(ctx context.Context, serverID string) (string, error) {
	srv, err := m.servers.FindByID(ctx, serverID)
	if err != nil {
		return "", err
	}
	return srv.Name, nil
}

func ignoreNotMember(err error) error {
	if errors.Is(err, memberprofile.ErrNotMember) {
		return nil
	}
	return err
}

func (m reportMembers) FindMemberSnapshot(ctx context.Context, serverID, userID string) (*report.MemberSnapshotData, error) {
	nick, err := m.profiles.Nickname(ctx, serverID, userID)
	if err := ignoreNotMember(err); err != nil {
		return nil, err
	}
	ov, err := m.profiles.Find(ctx, serverID, userID)
	if err != nil {
		return nil, err
	}
	return toMemberSnapshot(serverID, nick, ov), nil
}

func toMemberSnapshot(serverID string, nick *string, ov memberprofile.Overrides) *report.MemberSnapshotData {
	var links []string
	if ov.Links != nil {
		links = make([]string, 0, len(*ov.Links))
		for _, l := range *ov.Links {
			links = append(links, l.URL)
		}
	}
	return &report.MemberSnapshotData{
		ServerID:    serverID,
		Nickname:    nick,
		AvatarURL:   ov.AvatarURL,
		BannerURL:   ov.BannerURL,
		BannerColor: ov.BannerColor,
		Pronouns:    ov.Pronouns,
		Bio:         ov.Bio,
		StatusText:  ov.StatusText,
		NoteMusic:   (*report.NoteMusic)(ov.NoteMusic),
		Links:       links,
	}
}

type reportPerms struct{ svc *permission.Service }

func (p reportPerms) CanInChannel(ctx context.Context, _, channelID, userID string, want int64) (bool, error) {
	perms, err := p.svc.ChannelPerms(ctx, channelID, userID)
	if errors.Is(err, permission.ErrNotMember) || errors.Is(err, permission.ErrAgeRestricted) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return permission.Has(perms, want), nil
}

// AgeBlocked: sem conseguir ler as permissões, esconde (falha fechada).
func (p reportPerms) AgeBlocked(ctx context.Context, channelID, userID string) bool {
	snap, err := p.svc.ChannelSnapshot(ctx, channelID)
	if errors.Is(err, permission.ErrChannelNotFound) {
		return false // canal apagado: não há mais marca para conferir
	}
	return err != nil || snap.AgeBlocked(channelID, userID)
}

func (p reportPerms) HasServerPerm(ctx context.Context, serverID, userID string, want int64) (bool, error) {
	perms, err := p.svc.ServerPerms(ctx, serverID, userID)
	if errors.Is(err, permission.ErrNotMember) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return permission.Has(perms, want), nil
}
