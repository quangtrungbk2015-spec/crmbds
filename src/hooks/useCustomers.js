import { useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backend } from '@/api/backend';
import { useAuth } from '@/lib/AuthContext';
import { customerFileUrl, removeCustomerFile, uploadCustomerFile } from '@/api/customer-files';
import { isOnline } from '@/api/offline';
import { documentPath } from '@/lib/customer-profile';

export const customersKey = uid => ['customers', uid];

async function fetchAllCustomers() {
  const rows = [];
  for (let skip = 0; ; skip += 500) {
    const page = await backend.entities.Customer.list('full_name', 500, skip);
    rows.push(...page); if (page.length < 500) break;
  }
  return rows;
}

// Query only (no realtime channel): enough for pickers and name lookups.
export function useCustomersQuery() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: customersKey(user?.id), enabled: !!user, staleTime: 30000, queryFn: fetchAllCustomers });
  const customers = useMemo(() => query.data || [], [query.data]);
  // Only the creator's own customers can be linked to tasks and appointments.
  const ownCustomers = useMemo(() => customers.filter(c => c.created_by_id === user?.id), [customers, user?.id]);
  return { ...query, customers, ownCustomers };
}

export function useCustomers() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = customersKey(user?.id);
  const state = useCustomersQuery();
  useEffect(() => {
    if (!user) return undefined;
    return backend.entities.Customer.subscribe(() => cache.invalidateQueries({ queryKey: customersKey(user.id) }));
  }, [user?.id]);
  const save = useMutation({
    mutationFn: /** @param {{id?: string, data: Record<string, unknown>}} input */ ({ id, data }) =>
      id ? backend.entities.Customer.update(id, data) : backend.entities.Customer.create(data),
    onSuccess: () => cache.invalidateQueries({ queryKey: key }),
  });
  const remove = useMutation({ mutationFn: /** @param {string} id */ async id => {
    // The database cascades the document rows; the stored files have to be removed here first (best effort).
    const docs = await backend.entities.CustomerDocument.filter({ customer_id: id }, '-created_date', 1000).catch(() => []);
    if (docs.length && !isOnline()) throw new Error('Khách có tài liệu đính kèm; cần kết nối mạng để xóa cả tệp.');
    await Promise.all(docs.map(d => removeCustomerFile(d.file_path).catch(() => {})));
    return backend.entities.Customer.delete(id);
  },
    onSuccess: () => Promise.all([cache.invalidateQueries({ queryKey: key }), cache.invalidateQueries({ queryKey: ['customer-links', user?.id] })]) });
  return { ...state, save, remove };
}

export function useCustomer(id) {
  const state = useCustomers();
  const customer = state.customers.find(c => c.id === id) || null;
  return { ...state, customer, notFound: !state.isPending && !state.error && !customer };
}

// Map of customer id → full name for the creator's own customers.
export function useCustomerNames() {
  const { ownCustomers } = useCustomersQuery();
  return useMemo(() => new Map(ownCustomers.map(c => [c.id, c.full_name])), [ownCustomers]);
}

// Save/remove mutations without a query, for components that only write interactions.
export function useInteractionMutations(customerId) {
  const { user } = useAuth();
  const cache = useQueryClient();
  // Logging an interaction moves the customer's last/next contact dates, so refresh the customer lists too.
  const refresh = () => Promise.all([
    cache.invalidateQueries({ queryKey: ['customer-interactions', user?.id, customerId] }),
    cache.invalidateQueries({ queryKey: customersKey(user?.id) }),
  ]);
  const save = useMutation({
    mutationFn: /** @param {{id?: string, data: Record<string, unknown>}} input */ ({ id, data }) =>
      id ? backend.entities.CustomerInteraction.update(id, data) : backend.entities.CustomerInteraction.create({ ...data, customer_id: customerId }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: /** @param {string} id */ id => backend.entities.CustomerInteraction.delete(id), onSuccess: refresh });
  return { save, remove };
}

export function useCustomerInteractions(customerId) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const query = useQuery({ queryKey: ['customer-interactions', user?.id, customerId], enabled: !!user && !!customerId,
    queryFn: () => backend.entities.CustomerInteraction.filter({ customer_id: customerId }, '-occurred_at', 500) });
  useEffect(() => {
    if (!user || !customerId) return undefined;
    return backend.entities.CustomerInteraction.subscribe(() => cache.invalidateQueries({ queryKey: ['customer-interactions', user.id, customerId] }), { customer_id: customerId });
  }, [user?.id, customerId]);
  const interactions = useMemo(() => query.data || [], [query.data]);
  return { ...query, interactions, ...useInteractionMutations(customerId) };
}

// Appointments and tasks linked to one customer; only the creator's own are visible to them.
export function useCustomerLinks(customerId, enabled) {
  const { user } = useAuth();
  return useQuery({ queryKey: ['customer-links', user?.id, customerId], enabled: !!user && !!customerId && enabled,
    queryFn: async () => {
      const [appointments, tasks] = await Promise.all([
        backend.entities.Appointment.filter({ customer_id: customerId }, 'start_time', 200),
        backend.entities.Task.filter({ customer_id: customerId }, '-created_date', 200),
      ]);
      return { appointments, tasks };
    } });
}

export function useIsAdmin() {
  const { user } = useAuth();
  const query = useQuery({ queryKey: ['is-admin', user?.id], enabled: !!user, staleTime: 5 * 60000,
    queryFn: () => backend.auth.isAdmin() });
  return query.data === true;
}

// Properties linked to one customer (wanted, viewed, owned, consigned, traded).
export function useCustomerProperties(customerId) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ['customer-properties', user?.id, customerId];
  const query = useQuery({ queryKey: key, enabled: !!user && !!customerId,
    queryFn: () => backend.entities.CustomerProperty.filter({ customer_id: customerId }, '-created_date', 500) });
  const refresh = () => cache.invalidateQueries({ queryKey: key });
  const save = useMutation({
    mutationFn: /** @param {{id?: string, data: Record<string, unknown>}} input */ ({ id, data }) =>
      id ? backend.entities.CustomerProperty.update(id, data) : backend.entities.CustomerProperty.create({ ...data, customer_id: customerId }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: /** @param {string} id */ id => backend.entities.CustomerProperty.delete(id), onSuccess: refresh });
  const properties = useMemo(() => query.data || [], [query.data]);
  return { ...query, properties, save, remove };
}

// Documents (ID papers, contracts…) for one customer; files go to the private bucket first, then the row.
export function useCustomerDocuments(customerId) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = ['customer-documents', user?.id, customerId];
  const query = useQuery({ queryKey: key, enabled: !!user && !!customerId,
    queryFn: () => backend.entities.CustomerDocument.filter({ customer_id: customerId }, '-created_date', 500) });
  const refresh = () => cache.invalidateQueries({ queryKey: key });
  const upload = useMutation({
    mutationFn: /** @param {{file: File, category: string, title: string, notes?: string}} input */ async ({ file, category, title, notes = '' }) => {
      const path = documentPath(user.id, customerId, file.type, crypto.randomUUID());
      await uploadCustomerFile(path, file);
      try {
        return await backend.entities.CustomerDocument.create({ customer_id: customerId, category, title, notes, file_path: path,
          file_name: file.name.slice(0, 255), mime_type: file.type, size_bytes: file.size });
      } catch (error) { await removeCustomerFile(path).catch(() => {}); throw error; }
    },
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: /** @param {{id: string, data: Record<string, unknown>}} input */ ({ id, data }) => backend.entities.CustomerDocument.update(id, data),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: /** @param {{id: string, file_path: string}} doc */ async doc => {
      await backend.entities.CustomerDocument.delete(doc.id);
      await removeCustomerFile(doc.file_path).catch(() => {});
    },
    onSuccess: refresh,
  });
  const documents = useMemo(() => query.data || [], [query.data]);
  return { ...query, documents, upload, update, remove, openUrl: customerFileUrl };
}
