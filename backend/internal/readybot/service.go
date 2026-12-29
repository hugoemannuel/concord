package readybot

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"

	"gin-quickstart/backend/internal/botapp"
	"gin-quickstart/backend/internal/botrules"
)

// Official é o servidor oficial e a conta dona dele.
type Official struct{ ServerID, OwnerID string }

type store interface {
	// Official: ServerID vazio = não há (servidor próprio), ou a conta dona não vale mais.
	Official(ctx context.Context) (Official, error)
	// State: o bot já criado ("" = nenhum) e se ele já ficou pronto.
	State(ctx context.Context, key string) (botID string, finished bool, err error)
	Started(ctx context.Context, key, botID string) error
	Finished(ctx context.Context, key string) error
}

// Bots cria e edita (botapp.Service).
type Bots interface {
	Create(ctx context.Context, ownerID string, in botapp.Create) (botapp.Bot, string, error)
	Self(ctx context.Context, botID string) (botapp.Bot, error)
	Update(ctx context.Context, bot botapp.Bot, p botapp.Patch) (botapp.Bot, error)
	SetImage(ctx context.Context, bot botapp.Bot, kind botapp.ImageKind, url *string) (botapp.Bot, *string, error)
}

// Rules salva as regras (botrules.Service).
type Rules interface {
	Save(ctx context.Context, botID string, raw json.RawMessage) ([]botrules.Rule, error)
}

// Listings põe na vitrine (botapp.Listings).
type Listings interface {
	Publish(ctx context.Context, bot botapp.Bot) (botapp.Bot, error)
}

// Installer põe o bot num servidor (botapp.Installer).
type Installer interface {
	Install(ctx context.Context, serverID, actorID, botID string, in botapp.Install) (*botapp.Installed, error)
}

type Deps struct {
	Store     store
	Bots      Bots
	Rules     Rules
	Listings  Listings
	Installer Installer
}

type Service struct{ Deps }

func NewService(deps Deps) *Service { return &Service{deps} }

// Ensure cria os bots prontos que faltam. Uma falha fica no log e o que faltou continua
// no próximo boot, de onde parou.
func (s *Service) Ensure(ctx context.Context) {
	official, err := s.Store.Official(ctx)
	if err != nil {
		log.Printf("[readybot] servidor oficial: %v", err)
		return
	}
	if official.ServerID == "" {
		return
	}
	for _, it := range catalog {
		if err := s.ensure(ctx, it, official); err != nil {
			log.Printf("[readybot] %s: %v", it.key, err)
		}
	}
}

func (s *Service) ensure(ctx context.Context, it spec, official Official) error {
	botID, finished, err := s.Store.State(ctx, it.key)
	if err != nil || finished {
		return err
	}
	bot, err := s.born(ctx, it, official.OwnerID, botID)
	if err != nil {
		return fmt.Errorf("criar: %w", err)
	}
	if bot, err = s.dress(ctx, it, bot); err != nil {
		return fmt.Errorf("ficha: %w", err)
	}
	if _, err := s.Rules.Save(ctx, bot.ID, it.rules); err != nil {
		return fmt.Errorf("regras: %w", err)
	}
	if _, err := s.Installer.Install(ctx, official.ServerID, official.OwnerID, bot.ID, botapp.Install{Permissions: it.permissions}); err != nil {
		return fmt.Errorf("servidor oficial: %w", err)
	}
	// A vitrine vem por último: ninguém adiciona um bot pela metade.
	if _, err := s.Listings.Publish(ctx, bot); err != nil {
		return fmt.Errorf("vitrine: %w", err)
	}
	return s.Store.Finished(ctx, it.key)
}

// born devolve o bot que uma tentativa anterior criou ou cria um. O token não serve a
// ninguém: quem roda o bot é o motor das regras, e o dono pode gerar outro.
func (s *Service) born(ctx context.Context, it spec, ownerID, botID string) (botapp.Bot, error) {
	if botID != "" {
		bot, err := s.Bots.Self(ctx, botID)
		if !errors.Is(err, botapp.ErrNotFound) {
			return bot, err
		}
	}
	bot, _, err := s.Bots.Create(ctx, ownerID, botapp.Create{Name: it.name, Description: it.description})
	if err != nil {
		return botapp.Bot{}, err
	}
	return bot, s.Store.Started(ctx, it.key, bot.ID)
}

func (s *Service) dress(ctx context.Context, it spec, bot botapp.Bot) (botapp.Bot, error) {
	public := botapp.VisibilityPublic
	bot, err := s.Bots.Update(ctx, bot, botapp.Patch{
		Description: &it.description, Bio: &it.bio, AccentColor: &it.color, Visibility: &public, DefaultPermissions: &it.permissions,
	})
	if err != nil {
		return bot, err
	}
	bot, _, err = s.Bots.SetImage(ctx, bot, botapp.Avatar, &it.avatarURL)
	return bot, err
}
