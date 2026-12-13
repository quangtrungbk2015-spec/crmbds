import { useEntityList } from './useEntityList';
export function useTasks() {
  const { records, mutate, ...state } = useEntityList('Task', '-created_date');
  return { ...state, tasks: records, updateTask: (id, payload) => mutate('update', id, payload) };
}
