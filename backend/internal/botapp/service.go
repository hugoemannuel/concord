package botapp

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"fmt"
	"log"
	"math/big"
	"slices"
	"strings"
	"sync"

	"gin-quickstart/backend/internal/apicredential"
	"gin-quickstart/backend/internal/permission"
	"gin-quickstart/backend/internal/platform/authctx"
	"gin-quickstart/backend/internal/user"

	"github.com/google/uuid"
)

type store interface {
	Get(ctx context.Context, id string) (Bot, error)
	ListByOwner(ctx context.Context, ownerID string) ([]Bot, error)
	Create(ctx context.Context, in newBot) error
	Discard(ctx context.Context, id string) error
	Update(ctx context.Context, id string, p Patch, listing *string) error
	Names(ctx context.Context, userIDs []string) ([]string, error)
	Orphans(ctx context.Context) ([]string, error)
	BlockedByOwner(ctx context.Context, ownerID string) ([]string, error)
	Servers(ctx context.Context, botID string) ([]BotServer, error)
	SharesServer(ctx context.Context, userID, botID string) (bool, error)
}

// Tokens emite e esquece o token do bot (apicredential.Service).
type Tokens interface {
	Issue(ctx context.Context, in apicredential.New) (string, apicredential.Credential, error)
	Forget(userID string)
}

// Profiles muda o que o bot tem de usuário e avisa os apps (user.ProfileService).
type Profiles interface {
	UpdateProfile(ctx context.Context, userID string, in user.ProfileInput) (*user.User, error)
	SetAvatar(ctx context.Context, userID string, url *string) (*user.User, *string, error)
	SetBanner(ctx context.Context, userID string, url *string) (*user.User, *string, error)
}

// Users lê o usuário do bot (user.Service).
type Users interface {
	FindByID(ctx context.Context, id string) (*user.User, error)
}

// Eraser apaga o usuário do bot com tudo o que é dele, como a exclusão de conta
// (accountdeletion.Service): as mensagens ficam em nome de "Usuário removido".
type Eraser interface {
	Delete(ctx context.Context, userID string) error
}

type Deps struct {
	Store    store
	Tokens   Tokens
	Profiles Profiles
	Users    Users
	Eraser   Eraser
	Access   *Access
	// Team: contas do time (revisam a vitrine; nenhum bot imita o nome delas).
	Team []string
}

// Service cria e edita bots. A instalação fica no Installer e a vitrine, no Listings.
type Service struct {
	Deps
	// checkURL confere o endereço das interações antes de gravar (ex.: o ping);
	// nil = só o formato.
	checkURL func(ctx context.Context, bot Bot, url string) error
	// leaving olha os servidores do bot antes de ele ser apagado e devolve o que
	// fazer depois (avisar que os cargos dele saíram).
	leaving func(ctx context.Context, botID string) (left func())
	// erasing: bots sendo apagados agora (a exclusão deles também avisa AccountDeleted).
	erasing sync.Map
}

func NewService(deps Deps) *Service { return &Service{Deps: deps} }

// SetURLCheck liga a conferência do endereço das interações (no boot).
func (s *Service) SetURLCheck(fn func(ctx context.Context, bot Bot, url string) error) {
	s.checkURL = fn
}

// Create cria o bot e devolve o token, que não dá para ver de novo.
func (s *Service) Create(ctx context.Context, ownerID string, in Create) (Bot, string, error) {
	team, err := s.Store.Names(ctx, s.Team)
	if err != nil {
		return Bot{}, "", err
	}
	name, err := cleanName(in.Name, team)
	if err != nil {
		return Bot{}, "", err
	}
	description, err := cleanDescription(in.Description)
	if err != nil {
		return Bot{}, "", err
	}
	public, private, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		return Bot{}, "", err
	}
	row := newBot{
		ID: uuid.NewString(), OwnerID: ownerID, Name: name, Description: description,
		PublicKey: public, PrivateKey: private, Permissions: DefaultPermissions,
	}
	if err := s.insert(ctx, &row, strings.TrimSpace(in.Username), team); err != nil {
		return Bot{}, "", err
	}
	token, _, err := s.Tokens.Issue(ctx, apicredential.New{Kind: authctx.Bot, UserID: row.ID})
	if err != nil {
		if discardErr := s.Store.Discard(ctx, row.ID); discardErr != nil {
			log.Printf("[botapp] desfazer a criação de %s: %v", row.ID, discardErr)
		}
		return Bot{}, "", err
	}
	bot, err := s.Store.Get(ctx, row.ID)
	return bot, token, err
}

// DefaultPermissions: o que um bot novo pede ao ser instalado.
const DefaultPermissions = permission.ViewChannel | permission.SendMessages | permission.AttachFiles |
	permission.AddReactions | permission.ReadHistory | permission.UseExternalEmojis

// usernameTries: quantos finais aleatórios tentar quando o @ sugerido já existe.
const usernameTries = 5

// insert grava com o @ pedido ou, sem pedido, com um sugerido pelo nome.
func (s *Service) insert(ctx context.Context, row *newBot, username string, team []string) error {
	row.Username = username
	if username != "" {
		if err := checkUsername(username, team); err != nil {
			return err
		}
		return s.Store.Create(ctx, *row)
	}
	base := usernameFrom(row.Name)
	candidate := base
	if checkUsername(base, team) != nil {
		base = "bot"
		candidate = base + "_" + randomDigits()
	}
	for range usernameTries {
		row.Username = candidate
		if err := s.Store.Create(ctx, *row); !errors.Is(err, ErrUsernameTaken) {
			return err
		}
		candidate = base + "_" + randomDigits()
	}
	return ErrUsernameTaken
}

func randomDigits() string {
	n, err := rand.Int(rand.Reader, big.NewInt(100000))
	if err != nil {
		return "00000"
	}
	return fmt.Sprintf("%05d", n)
}

// Owned devolve o bot se é da pessoa. O de outra pessoa é "não encontrado":
// ninguém descobre que um bot privado existe.
func (s *Service) Owned(ctx context.Context, userID, botID string) (Bot, error) {
	bot, err := s.find(ctx, botID)
	if err != nil {
		return Bot{}, err
	}
	if !bot.ownedBy(userID) {
		return Bot{}, ErrNotFound
	}
	return bot, nil
}

func (s *Service) find(ctx context.Context, botID string) (Bot, error) {
	if uuid.Validate(botID) != nil {
		return Bot{}, ErrNotFound
	}
	return s.Store.Get(ctx, botID)
}

// View: o dono e o time veem a ficha inteira; os outros, a pública de um bot
// público ou de um que está num servidor com eles (o perfil dele já aparece lá).
func (s *Service) View(ctx context.Context, userID, botID string) (any, error) {
	bot, err := s.find(ctx, botID)
	if err != nil {
		return nil, err
	}
	switch {
	case bot.ownedBy(userID), bot.Listing != ListingNone && s.isTeam(userID):
		return bot, nil
	case bot.Suspended:
		return nil, ErrNotFound
	case bot.Visibility == VisibilityPublic:
		return bot.PublicBot, nil
	}
	shares, err := s.Store.SharesServer(ctx, userID, bot.ID)
	if err != nil {
		return nil, err
	}
	if !shares {
		return nil, ErrNotFound
	}
	return bot.PublicBot, nil
}

func (s *Service) isTeam(userID string) bool { return slices.Contains(s.Team, userID) }

func (s *Service) Mine(ctx context.Context, ownerID string) ([]Bot, error) {
	return s.Store.ListByOwner(ctx, ownerID)
}

// Self: a ficha vista pelo próprio bot.
func (s *Service) Self(ctx context.Context, botID string) (Bot, error) { return s.find(ctx, botID) }

func (s *Service) Servers(ctx context.Context, botID string) ([]BotServer, error) {
	return s.Store.Servers(ctx, botID)
}

// Update muda o bot. Quem chama já conferiu que a pessoa é dona ou que é o próprio bot.
func (s *Service) Update(ctx context.Context, bot Bot, p Patch) (Bot, error) {
	p, err := s.clean(ctx, bot, p)
	if err != nil {
		return Bot{}, err
	}
	if p.changesProfile() {
		if err := s.updateProfile(ctx, bot, p); err != nil {
			return Bot{}, err
		}
	}
	if err := s.Store.Update(ctx, bot.ID, p, nextListing(bot, p)); err != nil {
		return Bot{}, err
	}
	s.Access.Forget(bot.ID)
	return s.Store.Get(ctx, bot.ID)
}

// nextListing: aprovado que muda de cara volta para a fila do time; quem fica
// privado sai da vitrine. nil = não muda.
func nextListing(bot Bot, p Patch) *string {
	to := bot.Listing
	switch {
	case p.Visibility != nil && *p.Visibility == VisibilityPrivate:
		to = ListingNone
	case p.changesListing() && bot.Listing == ListingApproved:
		to = ListingPending
	}
	if to == bot.Listing {
		return nil
	}
	return &to
}

func (s *Service) clean(ctx context.Context, bot Bot, p Patch) (Patch, error) {
	if p.Name != nil {
		team, err := s.Store.Names(ctx, s.Team)
		if err != nil {
			return p, err
		}
		name, err := cleanName(*p.Name, team)
		if err != nil {
			return p, err
		}
		p.Name = &name
	}
	if p.Description != nil {
		description, err := cleanDescription(*p.Description)
		if err != nil {
			return p, err
		}
		p.Description = &description
	}
	if p.Visibility != nil && *p.Visibility != VisibilityPrivate && *p.Visibility != VisibilityPublic {
		return p, ErrInvalidVisibility
	}
	if p.DefaultPermissions != nil {
		perms := permission.Normalize(*p.DefaultPermissions)
		p.DefaultPermissions = &perms
	}
	return s.cleanInteractions(ctx, bot, p)
}

func (s *Service) cleanInteractions(ctx context.Context, bot Bot, p Patch) (Patch, error) {
	if p.InteractionsURL == nil {
		return p, nil
	}
	url, err := cleanURL(*p.InteractionsURL)
	if err != nil {
		return p, err
	}
	if url == nil {
		empty := ""
		p.InteractionsURL = &empty
		return p, nil
	}
	if s.checkURL != nil {
		if err := s.checkURL(ctx, bot, *url); err != nil {
			return p, err
		}
	}
	p.InteractionsURL = url
	return p, nil
}

func (s *Service) updateProfile(ctx context.Context, bot Bot, p Patch) error {
	u, err := s.Users.FindByID(ctx, bot.ID)
	if err != nil {
		return err
	}
	in := user.ProfileInput{
		DisplayName: u.DisplayName, Pronouns: u.Pronouns, Bio: u.Bio, StatusText: u.StatusText,
		BannerColor: u.BannerColor, Links: u.Links,
	}
	if p.Name != nil {
		in.DisplayName = *p.Name
	}
	if p.Bio != nil {
		in.Bio = *p.Bio
	}
	if p.AccentColor != nil {
		in.BannerColor = p.AccentColor
	}
	if _, err := s.Profiles.UpdateProfile(ctx, bot.ID, in); err != nil {
		if errors.Is(err, user.ErrInvalidProfile) {
			return ErrInvalidProfile
		}
		return err
	}
	return nil
}

// ImageKind: qual imagem do bot.
type ImageKind int

const (
	Avatar ImageKind = iota
	Banner
)

// SetImage troca (ou tira, com nil) a foto ou o banner e devolve a imagem antiga,
// para apagar o arquivo.
func (s *Service) SetImage(ctx context.Context, bot Bot, kind ImageKind, url *string) (Bot, *string, error) {
	set := s.Profiles.SetAvatar
	if kind == Banner {
		set = s.Profiles.SetBanner
	}
	_, old, err := set(ctx, bot.ID, url)
	if err != nil {
		return Bot{}, nil, err
	}
	if bot.Listing == ListingApproved {
		pending := ListingPending
		if err := s.Store.Update(ctx, bot.ID, Patch{}, &pending); err != nil {
			return Bot{}, old, err
		}
	}
	updated, err := s.Store.Get(ctx, bot.ID)
	return updated, old, err
}

// NewToken troca o token: o antigo para de valer e as conexões do bot caem.
func (s *Service) NewToken(ctx context.Context, bot Bot) (string, error) {
	token, _, err := s.Tokens.Issue(ctx, apicredential.New{Kind: authctx.Bot, UserID: bot.ID})
	return token, err
}
