import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { ChatMessage } from '@/types/chat';

// Edge Function 호출 전 세션 유효성 확인 및 갱신. 만료 시 자동 로그아웃
async function ensureFreshSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    await supabase.auth.signOut({ scope: 'local' });
    throw new Error('로그인이 필요합니다.');
  }
  // 토큰 만료 60초 전이면 선제적으로 갱신
  const expiresAt = session.expires_at ?? 0;
  if (expiresAt - Math.floor(Date.now() / 1000) < 60) {
    const { error } = await supabase.auth.refreshSession();
    if (error) {
      // refresh token도 만료 → 로그아웃 처리
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error('세션이 만료되었습니다. 다시 로그인해주세요.');
    }
  }
}

export async function getMessages(userId: string, limit = 50): Promise<ChatMessage[]> {
  const { data, error } = await supabase
    .from('chat_messages')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(limit);

  if (error) throw new Error('대화 내역을 불러오지 못했습니다.');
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

  if (error) throw new Error('메시지 전송에 실패했습니다. 네트워크 연결을 확인해주세요.');
  return data as ChatMessage;
}

export async function sendInBodyUpdate(
  userId: string,
  entry: {
    weight_kg?: number;
    muscle_mass_kg?: number;
    body_fat_pct?: number;
    bmi?: number;
    basal_metabolic_rate?: number;
  }
): Promise<{ userMsg: ChatMessage; aiMsg: ChatMessage }> {
  const parts: string[] = ['[인바디 기록]'];
  if (entry.weight_kg != null) parts.push(`체중 ${entry.weight_kg}kg`);
  if (entry.muscle_mass_kg != null) parts.push(`골격근량 ${entry.muscle_mass_kg}kg`);
  if (entry.body_fat_pct != null) parts.push(`체지방률 ${entry.body_fat_pct}%`);
  if (entry.bmi != null) parts.push(`BMI ${entry.bmi}`);
  if (entry.basal_metabolic_rate != null) parts.push(`기초대사량 ${entry.basal_metabolic_rate}kcal`);

  const userMsg = await sendMessage(userId, parts.join(' / '));
  const aiMsg = await requestAnalysis(userMsg.id);
  return { userMsg, aiMsg };
}

export async function requestAnalysis(messageId: string): Promise<ChatMessage> {
  // 만료된 JWT로 인한 401 방지
  await ensureFreshSession();

  const { data, error } = await supabase.functions.invoke('analyze-meal', {
    body: { message_id: messageId },
  });

  if (error) {
    // Edge Function 에러 상세 추출 시도
    let detail: string | undefined;
    try {
      if (error instanceof FunctionsHttpError) {
        const body = await error.context.json();
        detail = body?.error;
        console.error('requestAnalysis error body:', body);
      } else {
        // FunctionsRelayError 등 기타 에러
        const sources = [data, error.context];
        for (const src of sources) {
          if (src && typeof src === 'object' && 'error' in src) {
            detail = (src as { error: string }).error;
            break;
          }
          if (typeof src === 'string') { try { detail = JSON.parse(src).error; } catch {} }
          if (detail) break;
        }
      }
    } catch (parseErr) {
      console.error('requestAnalysis error (unparsed):', error, 'data:', data);
    }
    throw new Error(detail || '식단 분석에 실패했습니다. 다시 시도해주세요.');
  }
  return data as ChatMessage;
}
