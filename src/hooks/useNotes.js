import { useEntityList } from './useEntityList';
export function useNotes() {
  const { records, mutate, ...state } = useEntityList('Note', '-updated_date');
  return { ...state, allNotes: records, notes: records.filter(note => !note.deleted_at),
    createNote: payload => mutate('create', payload),
    updateNote: (id, payload) => mutate('update', id, payload),
    deleteNote: id => mutate('update', id, { deleted_at: new Date().toISOString() }),
    restoreNote: id => mutate('update', id, { deleted_at: '' }),
  };
}
