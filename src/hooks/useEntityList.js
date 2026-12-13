import { useCallback, useEffect, useState } from 'react';
import { backend } from '@/api/backend';
export function useEntityList(name, sort) {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const rows = [];
      for (let skip = 0; ; skip += 100) {
        const page = await backend.entities[name].list(sort, 100, skip);
        const items = page;
        rows.push(...items);
        if (items.length < 100) break;
      }
      setRecords(rows); setError('');
    } catch (e) { setError('Không tải được dữ liệu. Kiểm tra kết nối và thử lại.'); throw e; }
    finally { setLoading(false); }
  }, [name, sort]);
  useEffect(() => {
    load().catch(() => {});
    const off = backend.entities[name].subscribe(() => load().catch(() => {}));
    return off;
  }, [name, load]);
  const mutate = async (method, ...args) => {
    const result = await backend.entities[name][method](...args);
    await load().catch(() => {});
    return result;
  };
  return { records, loading, error, reload: load, mutate };
}
