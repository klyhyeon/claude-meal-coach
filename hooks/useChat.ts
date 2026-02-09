import { useState, useEffect, useCallback } from 'react';
import { ChatMessage } from '@/types/chat';
import * as chatService from '@/services/chat';
import { uploadMealPhoto } from '@/services/storage';

export function useChat(userId: string | undefined) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  useEffect(() => {
    if (!userId) return;
    loadMessages();
  }, [userId]);

  const loadMessages = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await chatService.getMessages(userId, 50);
      setMessages(data);
    } catch (e) {
      console.error('Failed to load messages:', e);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadOlderMessages = useCallback(async () => {
    if (!userId || messages.length === 0) return;
    try {
      const oldest = messages[0].created_at;
      const older = await chatService.getOlderMessages(userId, oldest, 30);
      if (older.length > 0) {
        setMessages((prev) => [...older, ...prev]);
      }
    } catch (e) {
      console.error('Failed to load older messages:', e);
    }
  }, [userId, messages]);

  const sendMessage = useCallback(
    async (text: string, imageUris: string[]) => {
      if (!userId) return;

      setSending(true);
      try {
        // 1. Upload images
        const uploadedPaths: string[] = [];
        for (const uri of imageUris) {
          const path = await uploadMealPhoto(userId, uri);
          uploadedPaths.push(path);
        }

        // 2. Save user message
        const userMsg = await chatService.sendMessage(
          userId,
          text || null,
          uploadedPaths
        );
        setMessages((prev) => [...prev, userMsg]);

        // 3. Request AI analysis
        setAnalyzing(true);
        setSending(false);

        const aiMsg = await chatService.requestAnalysis(userMsg.id);
        setMessages((prev) => [...prev, aiMsg]);
      } catch (e) {
        console.error('Failed to send message:', e);
      } finally {
        setSending(false);
        setAnalyzing(false);
      }
    },
    [userId]
  );

  return {
    messages,
    loading,
    sending,
    analyzing,
    sendMessage,
    loadOlderMessages,
    refresh: loadMessages,
  };
}
