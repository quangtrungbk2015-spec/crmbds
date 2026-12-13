import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backend } from '@/api/backend';
import { useAuth } from '@/lib/AuthContext';

export function useTeam() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ['team-members', user?.id];
  const query = useQuery({ queryKey: key, enabled: !!user, refetchInterval:15000, queryFn: async () => {
    const data = await backend.entities.TeamMember.list('name', 1000);
    return data;
  }});
  const add = useMutation({ mutationFn: /** @param {Record<string, unknown>} data */ (data) => backend.entities.TeamMember.create(data),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }) });
  const remove = useMutation({ mutationFn: /** @param {string} id */ (id) => backend.entities.TeamMember.delete(id),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }) });
  return { ...query, members: query.data || [], add, remove };
}
