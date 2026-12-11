package proposal

import "context"

// CommentsToMirror lista, do mais antigo, os comentários de cards com issue
// que ainda não foram para ela.
func (r *Repository) CommentsToMirror(ctx context.Context, limit int) ([]CommentToMirror, error) {
	rows, err := r.db.Query(ctx, `
		SELECT c.id, p.github_issue_number
		FROM proposal_comments c
		JOIN proposals p ON p.id = c.proposal_id
		WHERE NOT c.github_mirrored AND p.github_issue_number IS NOT NULL
		ORDER BY c.created_at, c.id
		LIMIT $1`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []CommentToMirror
	for rows.Next() {
		var m CommentToMirror
		if err := rows.Scan(&m.CommentID, &m.IssueNumber); err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

// SetCommentsMirrored marca os comentários que já estão na issue.
func (r *Repository) SetCommentsMirrored(ctx context.Context, ids []string) error {
	_, err := r.db.Exec(ctx, `UPDATE proposal_comments SET github_mirrored = true WHERE id = ANY($1::uuid[])`, ids)
	return err
}
