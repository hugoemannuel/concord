package admin

import (
	"context"
	"fmt"
)

// accountsReader: as consultas das contas (UsersRepository).
type accountsReader interface {
	Search(ctx context.Context, s search, page int) ([]UserRow, bool, error)
	Account(ctx context.Context, id string) (UserDetail, error)
	Target(ctx context.Context, id string) (Target, error)
	Servers(ctx context.Context, id string) ([]UserServer, int, error)
	Badges(ctx context.Context, id string) ([]UserBadge, error)
	LastDevice(ctx context.Context, id string) (*DeviceAccess, error)
}

// BadgeNamer: "Badge: tier" pelo catálogo (badge.TierLabel).
type BadgeNamer func(category string, tier int) string

// Accounts: a busca e o detalhe das contas.
type Accounts struct {
	repo   accountsReader
	live   LiveCounts
	team   *Team
	badges BadgeNamer
}

func NewAccounts(repo accountsReader, live LiveCounts, team *Team, badges BadgeNamer) *Accounts {
	return &Accounts{repo: repo, live: live, team: team, badges: badges}
}

// Search: uma página da busca, com quem é do time marcado.
func (a *Accounts) Search(ctx context.Context, raw string, page int) (UserPage, error) {
	rows, more, err := a.repo.Search(ctx, parseSearch(raw), page)
	if err != nil {
		return UserPage{}, err
	}
	return UserPage{Users: a.markTeam(rows), HasMore: more}, nil
}

func (a *Accounts) markTeam(rows []UserRow) []UserRow {
	for i := range rows {
		rows[i].Team = a.team.Has(rows[i].ID)
	}
	return rows
}

// Detail: a conta, os servidores, os badges, o último acesso e se está online.
func (a *Accounts) Detail(ctx context.Context, id string) (UserDetail, error) {
	d, err := a.repo.Account(ctx, id)
	if err != nil {
		return UserDetail{}, err
	}
	if d.Servers, d.ServersTotal, err = a.repo.Servers(ctx, id); err != nil {
		return UserDetail{}, fmt.Errorf("servidores da conta: %w", err)
	}
	if d.Badges, err = a.repo.Badges(ctx, id); err != nil {
		return UserDetail{}, fmt.Errorf("badges da conta: %w", err)
	}
	if d.LastDevice, err = a.repo.LastDevice(ctx, id); err != nil {
		return UserDetail{}, fmt.Errorf("último acesso: %w", err)
	}
	for i := range d.Badges {
		d.Badges[i].Name = a.badges(d.Badges[i].Category, d.Badges[i].Tier)
	}
	d.Online = a.live.IsOnline(id)
	d.Team = a.team.Has(id)
	return d, nil
}
