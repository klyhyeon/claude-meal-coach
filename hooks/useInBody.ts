import { useState, useEffect, useCallback } from 'react';
import { InBodyEntry } from '@/types/inbody';
import * as inbodyService from '@/services/inbody';
import { sendInBodyUpdate } from '@/services/chat';

export function useInBody(userId: string | undefined) {
  const [entries, setEntries] = useState<InBodyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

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

  useEffect(() => {
    if (!userId) return;
    loadEntries();
  }, [userId, loadEntries]);

  const addEntry = useCallback(
    async (entry: Parameters<typeof inbodyService.addInBodyEntry>[1]) => {
      if (!userId) return;
      const newEntry = await inbodyService.addInBodyEntry(userId, entry);
      setEntries((prev) => [newEntry, ...prev]);

      // 인바디 기록을 채팅에 전송 → AI 코치 코멘트 요청 (백그라운드)
      setAnalyzing(true);
      try {
        await sendInBodyUpdate(userId, entry);
      } catch (e) {
        console.error('InBody AI comment failed:', e);
      } finally {
        setAnalyzing(false);
      }

      return newEntry;
    },
    [userId]
  );

  const deleteEntry = useCallback(async (id: string) => {
    await inbodyService.deleteInBodyEntry(id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, []);

  return { entries, loading, analyzing, addEntry, deleteEntry, refresh: loadEntries };
}
