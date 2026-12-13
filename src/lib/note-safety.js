export const snapshot = note => structuredClone({ title: note.title || '', content: note.content || '',
  note_type: note.note_type || 'text', items: note.items || [], tags: note.tags || [],
  notebook_id: note.notebook_id || '', is_pinned: !!note.is_pinned });
export function withRevision(note, payload) {
  return note ? { ...payload, revisions: [...(note.revisions || []).slice(-19), { ...snapshot(note), saved_at: note.updated_date || new Date().toISOString() }] } : payload;
}
export function draftKey(userId, noteId) { return `so-tay-draft:${userId}:${noteId || 'new'}`; }
