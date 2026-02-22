import { useState, useEffect, useCallback, useRef } from 'react';
import { ChatMessage } from '@/types/chat';
import * as chatService from '@/services/chat';
import { uploadMealPhoto } from '@/services/storage';

function getErrorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  return 'AI 분석에 실패했습니다. 다시 시도해주세요.';
}

export function useChat(userId: string | undefined) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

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

  useEffect(() => {
    if (!userId) return;
    loadMessages();
  }, [userId, loadMessages]);

  const loadOlderMessages = useCallback(async () => {
    if (!userId || messagesRef.current.length === 0) return;
    try {
      const oldest = messagesRef.current[0].created_at;
      const older = await chatService.getOlderMessages(userId, oldest, 30);
      if (older.length > 0) {
        setMessages((prev) => [...older, ...prev]);
      }
    } catch (e) {
      console.error('Failed to load older messages:', e);
    }
  }, [userId]);

  const clearError = useCallback(() => setError(null), []);

  const sendMessage = useCallback(
    async (text: string, imageUris: string[]) => {
      if (!userId) return;

      setSending(true);
      setError(null);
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
        setSending(false);
        setAnalyzing(true);

        const aiMsg = await chatService.requestAnalysis(userMsg.id);
        setMessages((prev) => [...prev, aiMsg]);
      } catch (e: unknown) {
        console.error('Failed to send message:', e);
        setError(getErrorMessage(e));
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
    error,
    clearError,
    sendMessage,
    loadOlderMessages,
    refresh: loadMessages,
  };
}
