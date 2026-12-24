package forum

import (
	"context"
	"strconv"
	"strings"

	"gin-quickstart/backend/internal/memberprofile"
	"gin-quickstart/backend/internal/message"
	"gin-quickstart/backend/internal/topic"

	"github.com/jackc/pgx/v5"
)

// A lista de posts: uma consulta pela página (com índice para cada ordem) e uma
// pelos detalhes de quem está nela.

// Posts: uma página, sem os fixados.
func (r *Repository) Posts(ctx context.Context, viewerID, channelID string, f Filter) ([]Post, error) {
	column := sortColumn(f.Sort)
	where, args := filterSQL(viewerID, channelID, f)
	where += ` AND t.pinned_at IS NULL`
	if f.Cursor != nil {
		args = append(args, f.Cursor.At, f.Cursor.ID)
		where += ` AND (` + column + `, t.channel_id) < ($` + strconv.Itoa(len(args)-1) + `, $` + strconv.Itoa(len(args)) + `::uuid)`
	}
	return r.posts(ctx, viewerID, where+` ORDER BY `+column+` DESC, t.channel_id DESC LIMIT `+strconv.Itoa(f.Limit), args)
}

// Pinned: os fixados que passam no mesmo filtro.
func (r *Repository) Pinned(ctx context.Context, viewerID, channelID string, f Filter) ([]Post, error) {
	where, args := filterSQL(viewerID, channelID, f)
	return r.posts(ctx, viewerID, where+` AND t.pinned_at IS NOT NULL ORDER BY t.pinned_at DESC, t.channel_id LIMIT `+strconv.Itoa(MaxPinned), args)
}

// Post: um post só, com os detalhes.
func (r *Repository) Post(ctx context.Context, viewerID, topicID string) (*Post, error) {
	posts, err := r.posts(ctx, viewerID, ` WHERE t.channel_id = $2`, []any{viewerID, topicID})
	if err == nil && len(posts) == 0 {
		err = topic.ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &posts[0], nil
}

func sortColumn(sort string) string {
	if sort == SortCreated {
		return "t.created_at"
	}
	return "t.last_activity_at"
}

// filterSQL monta o WHERE do fórum, da etiqueta e do título. $1 é quem olha
// (topic.SelectSQL) e $2, o fórum.
func filterSQL(viewerID, channelID string, f Filter) (string, []any) {
	where, args := ` WHERE t.parent_id = $2`, []any{viewerID, channelID}
	if f.TagID != "" {
		args = append(args, f.TagID)
		where += ` AND EXISTS (SELECT 1 FROM topic_tags ft WHERE ft.topic_id = t.channel_id AND ft.tag_id::text = $` + strconv.Itoa(len(args)) + `)`
	}
	if f.Query != "" {
		args = append(args, likeEscaper.Replace(f.Query))
		where += ` AND search_normalize(c.name) LIKE '%' || search_normalize($` + strconv.Itoa(len(args)) + `::text) || '%'`
	}
	return where, args
}

// likeEscaper: o texto buscado é texto, não padrão.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

func (r *Repository) posts(ctx context.Context, viewerID, tail string, args []any) ([]Post, error) {
	rows, _ := r.db.Query(ctx, topic.SelectSQL+tail, args...)
	topics, err := pgx.CollectRows(rows, topic.Scan)
	if err != nil {
		return nil, err
	}
	posts := make([]Post, len(topics))
	index := make(map[string]*Post, len(topics))
	for i, t := range topics {
		posts[i].Topic = t
		index[t.ID] = &posts[i]
	}
	return posts, r.attachDetails(ctx, index)
}

// attachDetails põe autor, começo da mensagem e primeira imagem. A imagem de
// visualização única nunca aparece, nem a mensagem que já venceu.
func (r *Repository) attachDetails(ctx context.Context, posts map[string]*Post) error {
	ids := make([]string, 0, len(posts))
	for id := range posts {
		ids = append(ids, id)
	}
	rows, _ := r.db.Query(ctx, `
		SELECT c.id::text, u.id::text, u.username, u.display_name, `+memberprofile.AvatarExpr("smp", "u")+`, `+memberprofile.NameStyleExpr("smp", "u")+`,
			COALESCE(LEFT(m.content, $2), ''), m.expires_at IS NOT NULL, a.id::text, COALESCE(a.kind, ''), COALESCE(a.content_type, ''), COALESCE(a.filename, ''), COALESCE(a.size_bytes, 0), a.width, a.height
		FROM topics t
		JOIN channels c ON c.id = t.channel_id
		JOIN users u ON u.id = c.created_by
		LEFT JOIN server_member_profiles smp ON smp.server_id = c.server_id AND smp.user_id = u.id
		LEFT JOIN messages m ON m.id = t.first_message_id AND (m.expires_at IS NULL OR m.expires_at > now())
		LEFT JOIN LATERAL (
			SELECT * FROM message_attachments ma WHERE ma.message_id = m.id AND ma.kind = 'image' AND NOT ma.view_once ORDER BY ma.position LIMIT 1
		) a ON TRUE
		WHERE t.channel_id = ANY($1::uuid[])`, ids, previewRunes)
	details, err := pgx.CollectRows(rows, scanDetail)
	for _, d := range details {
		post := posts[d.topicID]
		post.Author, post.Preview, post.Image, post.Fleeting = &d.author, d.preview, d.image, d.fleeting
	}
	return err
}

type detail struct {
	topicID  string
	author   message.Author
	preview  string
	fleeting bool
	image    *message.Attachment
}

func scanDetail(row pgx.CollectableRow) (*detail, error) {
	d := &detail{}
	var imageID *string
	var image message.Attachment
	err := row.Scan(&d.topicID, &d.author.ID, &d.author.Username, &d.author.DisplayName, &d.author.AvatarURL, &d.author.NameStyle,
		&d.preview, &d.fleeting, &imageID, &image.Kind, &image.ContentType, &image.Filename, &image.SizeBytes, &image.Width, &image.Height)
	if imageID != nil {
		image.ID = *imageID
		d.image = &image
	}
	return d, err
}
