package report

import (
	"context"
	"encoding/json"
)

// Denúncia de mensagem de canal 18+ (ADR 0111): o administrador que não confirmou
// a idade vê a denúncia e pode resolvê-la, mas não o conteúdo denunciado. A fila
// da Salinha (time) não passa por aqui: é a revisão da plataforma.

// AdultEvidenceNotice ocupa o lugar do texto: o app antigo mostra como mensagem.
const AdultEvidenceNotice = "Mensagem de canal 18+. Confirme sua idade, abrindo o canal, para ver o conteúdo."

// hideAdultEvidence troca o conteúdo da evidência pelo aviso, mantendo de quem é
// e de onde veio.
func (s *Service) hideAdultEvidence(ctx context.Context, readerID string, r *Report) {
	if r.TargetType != TargetMessage || r.ChannelID == nil || !s.perms.AgeBlocked(ctx, *r.ChannelID, readerID) {
		return
	}
	var evidence Snapshot
	_ = json.Unmarshal(r.EvidenceSnapshot, &evidence) // ilegível: fica só o aviso
	full := evidence.Message
	if full == nil {
		full = &MessageSnapshot{}
	}
	r.EvidenceSnapshot, _ = json.Marshal(Snapshot{Message: &MessageSnapshot{
		Content:  AdultEvidenceNotice,
		AuthorID: full.AuthorID, AuthorName: full.AuthorName, AuthorUser: full.AuthorUser,
		ChannelID: full.ChannelID, ChannelName: full.ChannelName, ServerID: full.ServerID, ServerName: full.ServerName,
		CreatedAt: full.CreatedAt,
	}})
}
