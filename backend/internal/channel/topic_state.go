package channel

// TopicArchivedSQL diz se o tópico está arquivado (ADR 0115): fechado à mão ou
// parado há mais que o prazo dele. É conta na leitura, não há tarefa que
// arquive. Post fixado não arquiva por tempo. Vale para topics com o alias t.
const TopicArchivedSQL = `(t.closed_at IS NOT NULL OR (t.pinned_at IS NULL AND
	t.last_activity_at + make_interval(mins => t.auto_archive_minutes) <= now()))`
