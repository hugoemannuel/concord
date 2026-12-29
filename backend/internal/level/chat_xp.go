package level

import (
	"context"
	"log"
	"sync"
	"time"

	"gin-quickstart/backend/internal/platform/wsevent"
)

type chatXPStore interface {
	AddChatXP(ctx context.Context, userID string, baseXP int64, percent int, day string, dailyCap int64) (chatGrantResult, error)
}

type chatPublisher interface {
	SendToUser(userID string, event []byte)
}

type chatOpener struct {
	userID         string
	at             time.Time
	channelID      string
	conversationID string
}

type chatTarget struct {
	userID         string
	channelID      string
	conversationID string
}

// ChatXP concede XP por conversa no chat (servidores, DMs e grupos) exigindo
// outra conta real na sala, respeitando cooldown de 30 s e teto diário no banco.
type ChatXP struct {
	store     chatXPStore
	publisher chatPublisher
	real      RealAccounts
	events    EventMultiplier
	bonus     PersonalBonus
	now       func() time.Time

	mu            sync.Mutex
	lastGrant     map[string]time.Time
	lastContent   map[string]string
	roomActivity  map[string]map[string]time.Time
	pendingOpener map[string]chatOpener
	lastPrune     time.Time
}

func NewChatXP(store chatXPStore, publisher chatPublisher) *ChatXP {
	return &ChatXP{
		store:         store,
		publisher:     publisher,
		now:           time.Now,
		lastGrant:     make(map[string]time.Time),
		lastContent:   make(map[string]string),
		roomActivity:  make(map[string]map[string]time.Time),
		pendingOpener: make(map[string]chatOpener),
	}
}

func (c *ChatXP) WithRealAccounts(real RealAccounts) *ChatXP {
	c.real = real
	return c
}

func (c *ChatXP) WithEvents(events EventMultiplier) *ChatXP {
	c.events = events
	return c
}

func (c *ChatXP) WithPersonalBonus(bonus PersonalBonus) *ChatXP {
	c.bonus = bonus
	return c
}

func (c *ChatXP) WithClock(now func() time.Time) *ChatXP {
	c.now = now
	return c
}

// OnMessage avalia uma mensagem recém-publicada e concede XP se ela fizer parte
// de uma conversa real elegível.
func (c *ChatXP) OnMessage(ctx context.Context, msg ChatMessage) {
	if !isEligibleChatMessage(msg) {
		return
	}
	now := c.now()
	if !c.isRealAccount(ctx, msg.AuthorID, now) {
		return
	}
	targets := c.decideTargets(msg, now)
	for _, target := range targets {
		c.grantTarget(ctx, target, now)
	}
}

func (c *ChatXP) isRealAccount(ctx context.Context, userID string, now time.Time) bool {
	if c.real == nil {
		return true
	}
	return c.real.Lookup(ctx, []string{userID}, now)[userID]
}

func (c *ChatXP) decideTargets(msg ChatMessage, now time.Time) []chatTarget {
	c.mu.Lock()
	defer c.mu.Unlock()

	c.pruneIfDue(now)
	roomKey := chatRoomKey(msg.ChannelID, msg.ConversationID)
	hasOther := c.hasOtherActiveUser(roomKey, msg.AuthorID, now)
	opener, hasOpener := c.consumeOpener(roomKey, msg.AuthorID, now)

	var targets []chatTarget
	if hasOpener && !c.inCooldown(opener.userID, now) {
		c.lastGrant[opener.userID] = now
		targets = append(targets, chatTarget{
			userID:         opener.userID,
			channelID:      opener.channelID,
			conversationID: opener.conversationID,
		})
	}

	norm := normalizeChatContent(msg.Content)
	canEarn := !c.inCooldown(msg.AuthorID, now) && !c.isDuplicate(msg.AuthorID, norm, msg.HasMedia)
	if hasOther || hasOpener {
		if canEarn {
			c.recordEarn(msg.AuthorID, norm, msg.HasMedia, now)
			targets = append(targets, chatTarget{
				userID:         msg.AuthorID,
				channelID:      msg.ChannelID,
				conversationID: msg.ConversationID,
			})
		}
	} else if canEarn {
		c.pendingOpener[roomKey] = chatOpener{
			userID:         msg.AuthorID,
			at:             now,
			channelID:      msg.ChannelID,
			conversationID: msg.ConversationID,
		}
		if norm != "" && !msg.HasMedia {
			c.lastContent[msg.AuthorID] = norm
		}
	}

	c.touchRoom(roomKey, msg.AuthorID, now)
	return targets
}

func (c *ChatXP) inCooldown(userID string, now time.Time) bool {
	last, ok := c.lastGrant[userID]
	return ok && now.Sub(last) < ChatCooldown
}

func (c *ChatXP) isDuplicate(userID, norm string, hasMedia bool) bool {
	if hasMedia || norm == "" {
		return false
	}
	return c.lastContent[userID] == norm
}

func (c *ChatXP) recordEarn(userID, norm string, hasMedia bool, now time.Time) {
	c.lastGrant[userID] = now
	if !hasMedia && norm != "" {
		c.lastContent[userID] = norm
	}
}

func (c *ChatXP) hasOtherActiveUser(roomKey, authorID string, now time.Time) bool {
	users := c.roomActivity[roomKey]
	found := false
	for id, at := range users {
		if now.Sub(at) > ChatActiveWindow {
			delete(users, id)
			continue
		}
		if id != authorID {
			found = true
		}
	}
	return found
}

func (c *ChatXP) consumeOpener(roomKey, authorID string, now time.Time) (chatOpener, bool) {
	opener, ok := c.pendingOpener[roomKey]
	if !ok {
		return chatOpener{}, false
	}
	if now.Sub(opener.at) > ChatOpenerWindow {
		delete(c.pendingOpener, roomKey)
		return chatOpener{}, false
	}
	if opener.userID == authorID {
		return chatOpener{}, false
	}
	delete(c.pendingOpener, roomKey)
	return opener, true
}

func (c *ChatXP) touchRoom(roomKey, userID string, now time.Time) {
	if c.roomActivity[roomKey] == nil {
		c.roomActivity[roomKey] = make(map[string]time.Time)
	}
	c.roomActivity[roomKey][userID] = now
}

func (c *ChatXP) pruneIfDue(now time.Time) {
	if now.Sub(c.lastPrune) < ChatActiveWindow {
		return
	}
	c.lastPrune = now
	c.pruneRoomActivity(now)
	c.prunePendingOpeners(now)
}

func (c *ChatXP) pruneRoomActivity(now time.Time) {
	for roomKey, users := range c.roomActivity {
		for id, at := range users {
			if now.Sub(at) > ChatActiveWindow {
				delete(users, id)
			}
		}
		if len(users) == 0 {
			delete(c.roomActivity, roomKey)
		}
	}
}

func (c *ChatXP) prunePendingOpeners(now time.Time) {
	for roomKey, op := range c.pendingOpener {
		if now.Sub(op.at) > ChatOpenerWindow {
			delete(c.pendingOpener, roomKey)
		}
	}
}

func (c *ChatXP) percentFor(ctx context.Context, userID string, now time.Time) int {
	percent := 100
	if c.events != nil {
		percent = c.events.Multiplier(now)
	}
	if c.bonus != nil {
		percent += c.bonus.Bonus(ctx, now, []string{userID})[userID]
	}
	return percent
}

func (c *ChatXP) grantTarget(ctx context.Context, target chatTarget, now time.Time) {
	percent := c.percentFor(ctx, target.userID, now)
	res, err := c.store.AddChatXP(ctx, target.userID, ChatXPBase, percent, brasiliaDay(now), ChatDailyBaseCap)
	if err != nil {
		log.Printf("[level] add chat xp (%s): %v", target.userID, err)
		return
	}
	if res.appliedXP <= 0 {
		return
	}
	c.announceChatGrant(target, res)
}

func (c *ChatXP) announceChatGrant(target chatTarget, res chatGrantResult) {
	progress := newProgress(target.userID, res.totalXP, res.voiceSeconds)
	c.publisher.SendToUser(target.userID, wsevent.Marshal("level:update", progress))
	c.publisher.SendToUser(target.userID, wsevent.Marshal("level:chat_xp", ChatXPEvent{
		XP:             res.appliedXP,
		BaseXP:         res.appliedBase,
		ChannelID:      target.channelID,
		ConversationID: target.conversationID,
		DailyXP:        res.dailyXP,
		DailyCap:       ChatDailyBaseCap,
	}))
	previous, _, _ := FromXP(res.totalXP - res.appliedXP)
	if progress.Level == previous {
		return
	}
	c.publisher.SendToUser(target.userID, wsevent.Marshal("level:up", LevelUpEvent{
		UserID:        target.userID,
		Level:         progress.Level,
		PreviousLevel: previous,
	}))
}
