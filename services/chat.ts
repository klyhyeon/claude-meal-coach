import { supabase } from './supabase';
import { ChatMessage } from '@/types/chat';

export async function getMessages(userId: string, limit = 50): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) throw error;
  return data as ChatMessage[];
}

export async function getOlderMessages(
  userId: string,
  beforeDate: string,
  limit = 30
): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('user_id', userId)
    .lt('created_at', beforeDate)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as ChatMessage[]).reverse();
}

export async function sendMessage(
  userId: string,
  content: string | null,
  imageUrls: string[] = []
): Promise<ChatMessage> {
  const { data, error } = await supabase
    .from('chat_messages')
    .insert({
      user_id: userId,
      role: 'user',
      content,
      image_urls: imageUrls,
    })
    .select()
    .single();

  if (error) throw error;
  return data as ChatMessage;
}

export async function requestAnalysis(messageId: string): Promise<ChatMessage> {
  const { data, error } = await supabase.functions.invoke('analyze-meal', {
    body: { message_id: messageId },
  });

  if (error) throw error;
  return data as ChatMessage;
}
