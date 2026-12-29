package botapp

import (
	"context"
	"slices"
	"strings"
	"unicode/utf8"
)

// Listings: a vitrine de bots e a revisão do time.
type Listings struct {
	bots  *Service
	store listingStore
}

type listingStore interface {
	Directory(ctx context.Context, query string) ([]Bot, error)
	PendingListings(ctx context.Context) ([]Bot, error)
	SetListing(ctx context.Context, id, from, to string, note *string, reviewer *string) error
}

func NewListings(bots *Service, store listingStore) *Listings {
	return &Listings{bots: bots, store: store}
}

// maxQuery: letras da busca que contam.
const maxQuery = 64

func (l *Listings) Directory(ctx context.Context, query string) ([]PublicBot, error) {
	if runes := []rune(strings.TrimSpace(query)); len(runes) > maxQuery {
		query = string(runes[:maxQuery])
	} else {
		query = string(runes)
	}
	list, err := l.store.Directory(ctx, query)
	if err != nil {
		return nil, err
	}
	public := make([]PublicBot, len(list))
	for i, b := range list {
		public[i] = b.PublicBot
	}
	return public, nil
}

// Pending: a fila de revisão, só para o time.
func (l *Listings) Pending(ctx context.Context, userID string) ([]Bot, error) {
	if !l.bots.isTeam(userID) {
		return nil, ErrForbidden
	}
	return l.store.PendingListings(ctx)
}

// Request: o dono pede para o bot aparecer na vitrine.
func (l *Listings) Request(ctx context.Context, bot Bot) (Bot, error) {
	switch {
	case bot.Listing != ListingNone && bot.Listing != ListingRejected:
		return Bot{}, ErrInvalidTransition
	case bot.Visibility != VisibilityPublic:
		return Bot{}, ErrListingPrivate
	case bot.Description == "":
		return Bot{}, ErrListingIncomplete
	}
	return l.set(ctx, bot, ListingPending, nil, nil)
}

// Withdraw: o dono tira o bot da vitrine ou da fila.
func (l *Listings) Withdraw(ctx context.Context, bot Bot) (Bot, error) {
	if bot.Listing == ListingNone {
		return bot, nil
	}
	return l.set(ctx, bot, ListingNone, nil, nil)
}

// Publish põe o bot direto na vitrine, sem a fila do time: só para os bots prontos da
// própria Salinha (readybot).
func (l *Listings) Publish(ctx context.Context, bot Bot) (Bot, error) {
	if bot.Listing == ListingApproved {
		return bot, nil
	}
	if bot.Visibility != VisibilityPublic {
		return Bot{}, ErrListingPrivate
	}
	return l.set(ctx, bot, ListingApproved, nil, nil)
}

var reviews = map[string][]string{
	ListingPending:  {ListingApproved, ListingRejected},
	ListingApproved: {ListingRejected},
	ListingRejected: {ListingApproved},
}

// Review: a decisão do time. Recusar pede um motivo, que o dono lê.
func (l *Listings) Review(ctx context.Context, userID, botID, to, note string) (Bot, error) {
	if !l.bots.isTeam(userID) {
		return Bot{}, ErrForbidden
	}
	bot, err := l.bots.find(ctx, botID)
	if err != nil {
		return Bot{}, err
	}
	if !slices.Contains(reviews[bot.Listing], to) || (to == ListingApproved && bot.Visibility != VisibilityPublic) {
		return Bot{}, ErrInvalidTransition
	}
	note = strings.TrimSpace(note)
	if utf8.RuneCountInString(note) > maxNote || (to == ListingRejected && note == "") {
		return Bot{}, ErrInvalidNote
	}
	var why *string
	if note != "" {
		why = &note
	}
	return l.set(ctx, bot, to, why, &userID)
}

func (l *Listings) set(ctx context.Context, bot Bot, to string, note, reviewer *string) (Bot, error) {
	if err := l.store.SetListing(ctx, bot.ID, bot.Listing, to, note, reviewer); err != nil {
		return Bot{}, err
	}
	return l.bots.find(ctx, bot.ID)
}
