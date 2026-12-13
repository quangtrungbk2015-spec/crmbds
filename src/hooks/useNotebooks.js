import { useEntityList } from './useEntityList';
export function useNotebooks() {
  const { records, mutate, ...state } = useEntityList('Notebook', 'created_date');
  return { ...state, notebooks: records,
    createNotebook: payload => mutate('create', payload),
    updateNotebook: (id, payload) => mutate('update', id, payload),
    deleteNotebook: id => mutate('delete', id),
    
  };
}
