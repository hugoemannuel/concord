package main

import (
	"gin-quickstart/backend/internal/forum"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/platform/media"
	"gin-quickstart/backend/internal/push"
	"gin-quickstart/backend/internal/topic"

	"github.com/gin-gonic/gin"
)

// trackTopics: a mensagem de tópico conta, reabre o tópico e avisa só quem
// participa (ADR 0115). As dos canais comuns passam direto.
func (a *app) trackTopics(inner message.EventPublisher) message.EventPublisher {
	mentions := push.Mentions{Members: push.NewRepository(a.db)}
	return topic.WrapMessages(inner, topic.NewTracker(topic.NewRepository(a.db), a.permissionService, mentions, a.hub))
}

// wireTopics: os tópicos dos canais de texto e os canais de fórum.
func (a *app) wireTopics(slowmode *message.Slowmode, repository *message.Repository, uploads *media.Store) {
	forumRepository := forum.NewRepository(a.db)
	topics := topic.NewService(topic.Deps{
		Store: topic.NewRepository(a.db), Perms: a.permissionService, Channels: a.channelService,
		Events: a.hub, Slowmode: slowmode, Audit: a.audit,
		Tags: forum.TagRules{Store: forumRepository},
	})
	forums := forum.NewService(forum.Deps{
		Store: forumRepository, Topics: topics, Messages: a.messageService, Events: a.hub, Audit: a.audit,
	})
	access := forum.UploadAccess{RoomAccess: a.roomAccess, Topics: topics}
	upload := message.NewAttachmentHandler(repository, uploads, a.uploadSpace, a.largeUploads, access, a.authService)
	a.route(func(_ *gin.Engine, api *gin.RouterGroup) {
		topic.Routes(api, topic.NewHandler(topics), a.authMiddleware)
		forum.Routes(api, forum.NewHandler(forums), upload.UploadToChannel, a.authMiddleware)
	})
}
