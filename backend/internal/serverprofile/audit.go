package serverprofile

import (
	"context"
	"strings"

	"gin-quickstart/backend/internal/audit"
)

// artLabel: a URL da imagem (trocar uma por outra também conta), as cores
// livres ou o degradê da paleta.
func artLabel(a Art) string {
	if a.Image != "" {
		return a.Image
	}
	if len(a.Colors) > 0 {
		return fillLabel(a.Colors, a.Angle)
	}
	return a.Preset
}

func traitsLabel(traits []Trait) string {
	parts := make([]string, 0, len(traits))
	for _, t := range traits {
		parts = append(parts, strings.TrimSpace(t.Emoji+" "+t.Text))
	}
	return strings.Join(parts, ", ")
}

func gamesLabel(games []Game) string {
	names := make([]string, 0, len(games))
	for _, g := range games {
		names = append(names, g.Name)
	}
	return strings.Join(names, ", ")
}

// tagFields: nil vira vazio (sem tag).
func tagFields(t *Tag) (name, badge, color string) {
	if t == nil {
		return "", "", ""
	}
	return t.Name, t.Badge, t.Color
}

// themeChanges: o fundo pronto, a imagem e o que foi feito à mão.
func themeChanges(changes []audit.Change, before, after Theme) []audit.Change {
	changes = audit.Diff(changes, "server_theme", before.Starter, after.Starter)
	changes = audit.Diff(changes, "server_theme_image", before.Image, after.Image)
	changes = audit.Diff(changes, "server_theme_dim", before.Dim, after.Dim)
	b, a := customOrEmpty(before), customOrEmpty(after)
	changes = audit.Diff(changes, "server_theme_colors", fillLabel(b.Colors, b.Angle), fillLabel(a.Colors, a.Angle))
	changes = audit.Diff(changes, "server_theme_border", b.Border, a.Border)
	changes = audit.Diff(changes, "server_theme_text", b.Text, a.Text)
	changes = audit.Diff(changes, "server_theme_blur", b.Blur, a.Blur)
	return audit.Diff(changes, "server_theme_position", b.Position, a.Position)
}

// profileChanges: o que mudou, com os nomes que o app traduz
// (features/auditlog/lib/auditDetails.ts).
func profileChanges(before, after Profile) []audit.Change {
	changes := audit.Diff(nil, "banner", artLabel(before.Banner), artLabel(after.Banner))
	changes = audit.Diff(changes, "traits", traitsLabel(before.Traits), traitsLabel(after.Traits))
	changes = audit.Diff(changes, "description", before.Description, after.Description)
	changes = audit.Diff(changes, "games", gamesLabel(before.Games), gamesLabel(after.Games))
	changes = audit.Diff(changes, "profile_private", before.Private, after.Private)
	changes = audit.Diff(changes, "strip", artLabel(before.Strip), artLabel(after.Strip))
	changes = themeChanges(changes, before.Theme, after.Theme)
	beforeName, beforeBadge, beforeColor := tagFields(before.Tag)
	afterName, afterBadge, afterColor := tagFields(after.Tag)
	changes = audit.Diff(changes, "tag_name", beforeName, afterName)
	changes = audit.Diff(changes, "tag_badge", beforeBadge, afterBadge)
	return audit.Diff(changes, "tag_color", beforeColor, afterColor)
}

// recordUpdate grava a edição (sem mudança, não grava).
func (s *Service) recordUpdate(ctx context.Context, serverID, actorID, serverName string, before, after Profile) {
	changes := profileChanges(before, after)
	if s.audit == nil || len(changes) == 0 {
		return
	}
	s.audit.Record(ctx, audit.Event{
		ServerID: serverID, ActorID: actorID, Action: audit.ServerUpdate,
		TargetType: audit.TargetServer, TargetID: serverID, TargetName: serverName,
		Changes: changes,
	})
}
