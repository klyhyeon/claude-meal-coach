import { useState, useEffect, useCallback } from 'react';
import { InBodyEntry } from '@/types/inbody';
import * as inbodyService from '@/services/inbody';

export function useInBody(userId: string | undefined) {
  const [entries, setEntries] = useState<InBodyEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    loadEntries();
  }, [userId]);

  const loadEntries = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await inbodyService.getInBodyEntries(userId);
      setEntries(data);
    } catch (e) {
      console.error('Failed to load InBody entries:', e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const addEntry = useCallback(
    async (entry: Parameters<typeof inbodyService.addInBodyEntry>[1]) => {
      if (!userId) return;
      const newEntry = await inbodyService.addInBodyEntry(userId, entry);
      setEntries((prev) => [newEntry, ...prev]);
      return newEntry;
    },
    [userId]
  );

  const deleteEntry = useCallback(async (id: string) => {
    await inbodyService.deleteInBodyEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  return { entries, loading, addEntry, deleteEntry, refresh: loadEntries };
}
