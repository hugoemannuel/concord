package report

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

// Denúncia de servidor (ADR 0147): vai só para a equipe da Salinha. Quem
// responde pelo servidor é o dono, então é nele que as ações da equipe caem.

// ErrOwnServer: o dono não denuncia o próprio servidor.
var ErrOwnServer = errors.New("você não pode denunciar o próprio servidor")

// ServerSnapshot é o servidor como quem denunciou o via na hora.
type ServerSnapshot struct {
	ServerID  string `json:"server_id"`
	Name      string `json:"name"`
	IconURL   string `json:"icon_url,omitempty"`
	BannerURL string `json:"banner_url,omitempty"`
	// StripURL e ThemeURL: a faixa e o fundo, que só os membros veem.
	StripURL    string     `json:"strip_url,omitempty"`
	ThemeURL    string     `json:"theme_url,omitempty"`
	Description string     `json:"description,omitempty"`
	Tag         string     `json:"tag,omitempty"`
	Traits      []string   `json:"traits,omitempty"`
	Games       []string   `json:"games,omitempty"`
	MemberCount int        `json:"member_count,omitempty"`
	CreatedAt   *time.Time `json:"created_at,omitempty"`
	// Limited: perfil privado visto pelo rank, só com o nome e a imagem.
	Limited bool `json:"limited,omitempty"`
}

// ServerData é o servidor e quem responde por ele.
type ServerData struct {
	OwnerID  string
	Snapshot ServerSnapshot
}

// ServerLookup lê o servidor como viewerID o vê. ErrNotFound para quem não vê
// nada dele, igual ao servidor que não existe.
type ServerLookup interface {
	FindVisible(ctx context.Context, serverID, viewerID string) (*ServerData, error)
}

// SetServers liga a leitura dos servidores (no boot).
func (s *Service) SetServers(servers ServerLookup) { s.evidence.servers = servers }

func (e *evidence) prepareServer(ctx context.Context, reporterID string, in CreateInput) (Report, error) {
	serverID := strings.TrimSpace(*in.ServerID)
	srv, err := e.servers.FindVisible(ctx, serverID, reporterID)
	if err != nil {
		return Report{}, err
	}
	if srv.OwnerID == reporterID {
		return Report{}, ErrOwnServer
	}
	snap, err := json.Marshal(Snapshot{Server: &srv.Snapshot})
	if err != nil {
		return Report{}, err
	}
	return Report{
		TargetType:       TargetServer,
		Destination:      in.Destination,
		Category:         in.Category,
		Details:          in.Details,
		ReporterID:       reporterID,
		ReportedUserID:   &srv.OwnerID,
		ServerID:         &serverID,
		EvidenceSnapshot: snap,
	}, nil
}

// forReporter é a denúncia como quem a fez pode ver: sem dizer quem é o dono,
// que o cartão do servidor também não mostra.
func forReporter(rep *Report) *Report {
	if rep.TargetType != TargetServer {
		return rep
	}
	own := *rep
	own.ReportedUserID, own.ReportedUsername, own.ReportedName = nil, nil, nil
	return &own
}
