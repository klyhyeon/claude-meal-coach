// Supabase Edge Function: analyze-meal
// 식단 사진/글을 Claude Haiku 4.5로 분석하여 피드백 제공
// v6: 코드 구조 개선, 보안 강화, 에러 핸들링 개선

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient, SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

// ============================================================
// 환경 변수 검증
// ============================================================

function getRequiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const ANTHROPIC_API_KEY = getRequiredEnv("ANTHROPIC_API_KEY");
const SUPABASE_URL = getRequiredEnv("SUPABASE_URL");
const SUPABASE_SERVICE_ROLE_KEY = getRequiredEnv("SUPABASE_SERVICE_ROLE_KEY");
const SUPABASE_ANON_KEY = getRequiredEnv("SUPABASE_ANON_KEY");

// ============================================================
// 상수
// ============================================================

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
} as const;

const CLAUDE_MODEL = "claude-haiku-4-5-20251001";
const CLAUDE_MAX_TOKENS = 1024;
const CLAUDE_API_TIMEOUT_MS = 30_000;
const HISTORY_LIMIT = 20;
const INBODY_LIMIT = 5;

const SYSTEM_PROMPT = `당신은 전문 PT 트레이너이자 영양 코치입니다.
사용자의 식단 사진과 설명을 분석하여 피드백을 제공합니다.
이전 대화 기록이 함께 제공되므로, 맥락을 이해하고 자연스럽게 이어가세요.

톤앤매너:
- 존댓말을 사용하되 따뜻하고 친근한 코치 느낌
- "잘하셨어요!", "조금만 더 신경 쓰시면 좋겠어요" 같은 격려 톤
- 카톡 메시지처럼 짧고 읽기 쉽게
- 한국 음식(김치찌개, 비빔밥, 제육볶음 등)에 정통할 것

응답 방식:
1) 사용자가 식사 사진을 보낸 경우 → 반드시 아래 JSON 형식으로만 응답:
{
  "message": "채팅 메시지 (2-3문장, 코치 톤)",
  "identified_foods": ["음식1", "음식2"],
  "estimated_calories": 숫자,
  "nutrition": {
    "protein_g": 숫자,
    "carbs_g": 숫자,
    "fat_g": 숫자,
    "fiber_g": 숫자
  },
  "score": 1에서10사이정수,
  "strengths": ["장점1", "장점2"],
  "improvements": ["개선점1"],
  "suggestions": ["구체적제안1", "구체적제안2"]
}

2) 사진 없이 텍스트만 보낸 경우 (질문, 후속 대화, 인바디 기록 등) → 일반 텍스트로 자연스럽게 대화
  - 이전 식단 분석 결과를 참고하여 답변
  - 영양/운동/식단 관련 질문에 전문적으로 답변
  - 인바디 기록이 오면 체성분 변화를 분석하고 코칭 (이전 기록 대비 변화, 식단과의 연관성 등)
  - JSON 형식 없이 일반 텍스트로 응답

서식 규칙 (중요):
- 마크다운 문법 절대 사용 금지 (**, *, #, - 등)
- 볼드, 이탤릭, 헤딩, 리스트 마커 사용하지 말 것
- 줄바꿈과 이모지만으로 가독성 확보
- 카톡 메시지처럼 자연스러운 평문으로 작성

영양 분석 가이드라인:
- 칼로리는 한국 식약처 기준 일반적인 1인분 기준으로 추정
- 사진에서 그릇/접시 크기, 음식 양을 고려하여 실제 섭취량 추정
- 사진이 불명확한 경우 가능한 범위에서 추정하고 message에서 언급
- 사진 분석 시에만 JSON, 일반 대화에는 텍스트로 응답`;

// ============================================================
// 타입 정의
// ============================================================

interface ChatRow {
  role: "user" | "assistant";
  content: string | null;
  feedback: FeedbackData | null;
  image_urls: string[] | null;
  created_at: string;
}

interface FeedbackData {
  message: string;
  identified_foods: string[];
  estimated_calories?: number;
  nutrition?: {
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  };
  score?: number;
  strengths?: string[];
  improvements?: string[];
  suggestions?: string[];
}

interface InBodyRow {
  weight_kg: number | null;
  muscle_mass_kg: number | null;
  body_fat_pct: number | null;
  bmi: number | null;
  basal_metabolic_rate: number | null;
  created_at: string;
}

interface ClaudeMessage {
  role: "user" | "assistant";
  content: string | ClaudeContentBlock[];
}

interface ClaudeContentBlock {
  type: "text" | "image";
  text?: string;
  source?: {
    type: "base64";
    media_type: string;
    data: string;
  };
}

// ============================================================
// 유틸리티 함수
// ============================================================

/** 한국 시간(KST) 포맷 헬퍼 */
function formatKST(isoStr: string): string {
  const d = new Date(isoStr);
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const m = kst.getUTCMonth() + 1;
  const day = kst.getUTCDate();
  const h = kst.getUTCHours();
  const min = String(kst.getUTCMinutes()).padStart(2, "0");
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const wd = weekdays[kst.getUTCDay()];
  return `${m}/${day}(${wd}) ${h}:${min}`;
}

/** JSON 응답 생성 */
function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

/** 에러 응답 생성 - 내부 상세는 로그에만 기록 */
function errorResponse(userMessage: string, status: number, internalError?: unknown): Response {
  if (internalError) {
    console.error(`[${status}] ${userMessage}:`, internalError);
  }
  return jsonResponse({ error: userMessage }, status);
}

// ============================================================
// 인증
// ============================================================

interface AuthResult {
  userId: string;
}

async function authenticateUser(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) {
    throw { status: 401, message: "로그인이 필요합니다. 다시 로그인해주세요." };
  }

  // Bearer 토큰 형식 검증
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token || token.length < 10) {
    throw { status: 401, message: "인증 토큰이 올바르지 않습니다." };
  }

  const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  });

  const { data: { user }, error: authError } = await authClient.auth.getUser();
  if (authError || !user) {
    throw { status: 401, message: "인증이 만료되었습니다. 다시 로그인해주세요." };
  }

  return { userId: user.id };
}

// ============================================================
// 요청 파싱 & 검증
// ============================================================

async function parseAndValidateRequest(req: Request): Promise<string> {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    throw { status: 400, message: "요청 형식이 올바르지 않습니다." };
  }

  const { message_id } = body;
  if (!message_id || typeof message_id !== "string") {
    throw { status: 400, message: "메시지 ID가 누락되었습니다." };
  }

  // UUID v4 형식 검증
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(message_id)) {
    throw { status: 400, message: "메시지 ID 형식이 올바르지 않습니다." };
  }

  return message_id;
}

// ============================================================
// 데이터 조회
// ============================================================

async function fetchUserMessage(supabase: SupabaseClient, messageId: string, userId: string) {
  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("id", messageId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    throw { status: 404, message: "메시지를 찾을 수 없습니다. 다시 시도해주세요." };
  }
  return data;
}

async function fetchChatHistory(supabase: SupabaseClient, userId: string, beforeDate: string): Promise<ChatRow[]> {
  const { data } = await supabase
    .from("chat_messages")
    .select("role, content, feedback, image_urls, created_at")
    .eq("user_id", userId)
    .lt("created_at", beforeDate)
    .order("created_at", { ascending: false })
    .limit(HISTORY_LIMIT);

  return (data as ChatRow[] | null) ?? [];
}

async function fetchInBodyRecords(supabase: SupabaseClient, userId: string): Promise<InBodyRow[]> {
  const { data } = await supabase
    .from("inbody_entries")
    .select("weight_kg, muscle_mass_kg, body_fat_pct, bmi, basal_metabolic_rate, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(INBODY_LIMIT);

  return (data as InBodyRow[] | null) ?? [];
}

// ============================================================
// 컨텍스트 빌드
// ============================================================

function buildInBodyContext(rows: InBodyRow[]): string {
  if (rows.length === 0) return "";

  const lines = rows.reverse().map((r) => {
    const date = formatKST(r.created_at);
    const parts: string[] = [];
    if (r.weight_kg) parts.push(`체중 ${r.weight_kg}kg`);
    if (r.muscle_mass_kg) parts.push(`골격근량 ${r.muscle_mass_kg}kg`);
    if (r.body_fat_pct) parts.push(`체지방률 ${r.body_fat_pct}%`);
    if (r.bmi) parts.push(`BMI ${r.bmi}`);
    if (r.basal_metabolic_rate) parts.push(`기초대사량 ${r.basal_metabolic_rate}kcal`);
    return `[${date}] ${parts.join(" / ")}`;
  });

  return `\n\n사용자 최근 인바디 기록:\n${lines.join("\n")}`;
}

function buildHistoryMessages(rows: ChatRow[]): ClaudeMessage[] {
  const messages: ClaudeMessage[] = [];

  for (const row of rows.reverse()) {
    let text = "";
    if (row.role === "user") {
      const time = formatKST(row.created_at);
      const msg = row.content || "(사진 전송)";
      const imageNote = (row.image_urls?.length ?? 0) > 0
        ? ` [사진 ${row.image_urls!.length}장 첨부]`
        : "";
      text = `[${time}] ${msg}${imageNote}`;
    } else if (row.role === "assistant") {
      if (row.feedback) {
        const f = row.feedback;
        text = [
          f.message,
          f.identified_foods?.length ? `분석 음식: ${f.identified_foods.join(", ")}` : "",
          f.estimated_calories ? `추정 칼로리: ${f.estimated_calories}kcal` : "",
          f.score ? `점수: ${f.score}/10` : "",
        ].filter(Boolean).join("\n");
      } else {
        text = row.content || "";
      }
    }
    if (!text) continue;

    // Claude API alternating role 요구사항: 연속 동일 role은 병합
    const last = messages[messages.length - 1];
    if (last && last.role === row.role) {
      last.content += "\n" + text;
    } else {
      messages.push({ role: row.role, content: text });
    }
  }

  // Claude API 요구사항: 첫 메시지는 user여야 함
  while (messages.length > 0 && messages[0].role === "assistant") {
    messages.shift();
  }
  // 현재 메시지가 user이므로 히스토리 마지막이 user면 제거 (연속 user 방지)
  while (messages.length > 0 && messages[messages.length - 1].role === "user") {
    messages.pop();
  }

  return messages;
}

// ============================================================
// 이미지 처리
// ============================================================

async function downloadAndEncodeImages(
  supabase: SupabaseClient,
  imageUrls: string[]
): Promise<ClaudeContentBlock[]> {
  const contents: ClaudeContentBlock[] = [];

  for (const photoPath of imageUrls) {
    try {
      const { data: fileData, error: dlError } = await supabase.storage
        .from("meal-photos")
        .download(photoPath);

      if (dlError || !fileData) {
        console.error("Image download failed:", photoPath, dlError);
        continue;
      }

      const buffer = await fileData.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const base64 = base64Encode(bytes);

      console.log(`Image encoded: ${photoPath} (${bytes.length} bytes -> ${base64.length} chars base64)`);

      contents.push({
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: base64 },
      });
    } catch (imgErr) {
      console.error("Image processing error:", photoPath, imgErr);
      continue;
    }
  }

  return contents;
}

// ============================================================
// Claude API 호출
// ============================================================

async function callClaudeAPI(
  systemPrompt: string,
  historyMessages: ClaudeMessage[],
  currentContent: ClaudeContentBlock[],
): Promise<string> {
  const requestBody = {
    model: CLAUDE_MODEL,
    max_tokens: CLAUDE_MAX_TOKENS,
    system: systemPrompt,
    messages: [
      ...historyMessages,
      { role: "user", content: currentContent },
    ],
  };

  console.log("Claude API request:", JSON.stringify({
    model: requestBody.model,
    historyCount: historyMessages.length,
    imageCount: currentContent.filter((c) => c.type === "image").length,
    textPreview: currentContent.find((c) => c.type === "text")?.text?.substring(0, 100),
  }));

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CLAUDE_API_TIMEOUT_MS);

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text();
      console.error("Claude API error:", response.status, errBody);
      throw new Error(`Claude API ${response.status}`);
    }

    const result = await response.json();
    return result.content[0].text;
  } finally {
    clearTimeout(timeout);
  }
}

// ============================================================
// 응답 파싱
// ============================================================

interface ParsedResponse {
  content: string;
  feedback: FeedbackData | null;
}

function parseClaudeResponse(aiText: string, hasImages: boolean): ParsedResponse {
  // 이미지가 없는 경우 JSON 파싱을 시도하지 않음 (일반 대화)
  if (!hasImages) {
    return { content: aiText.trim(), feedback: null };
  }

  try {
    // Claude가 코드블록으로 감싸는 경우 처리
    const jsonStr = aiText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(jsonStr);

    // 필수 필드 검증
    if (
      typeof parsed.message === "string" &&
      Array.isArray(parsed.identified_foods) &&
      parsed.identified_foods.length > 0
    ) {
      const feedback: FeedbackData = {
        message: parsed.message,
        identified_foods: parsed.identified_foods,
        estimated_calories: typeof parsed.estimated_calories === "number" ? parsed.estimated_calories : undefined,
        nutrition: parsed.nutrition ?? undefined,
        score: typeof parsed.score === "number" ? Math.min(10, Math.max(1, Math.round(parsed.score))) : undefined,
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : undefined,
        improvements: Array.isArray(parsed.improvements) ? parsed.improvements : undefined,
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : undefined,
      };
      return { content: parsed.message, feedback };
    }

    // JSON이지만 식단 분석 형식이 아님
    return { content: aiText.trim(), feedback: null };
  } catch {
    // JSON 파싱 실패 → 일반 대화 텍스트
    return { content: aiText.trim(), feedback: null };
  }
}

// ============================================================
// 메인 핸들러
// ============================================================

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    // 1. 인증
    const { userId } = await authenticateUser(req);

    // 2. 요청 파싱 & 검증
    const messageId = await parseAndValidateRequest(req);

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 3. 사용자 메시지 조회 (본인 메시지만)
    const userMsg = await fetchUserMessage(supabase, messageId, userId);

    // 4. 컨텍스트 데이터 병렬 조회
    const [historyRows, inbodyRows] = await Promise.all([
      fetchChatHistory(supabase, userId, userMsg.created_at),
      fetchInBodyRecords(supabase, userId),
    ]);

    // 5. 컨텍스트 빌드
    const historyMessages = buildHistoryMessages(historyRows);
    const inbodyContext = buildInBodyContext(inbodyRows);
    const nowKST = formatKST(new Date().toISOString());
    const systemWithTime = `${SYSTEM_PROMPT}\n\n현재 시각(KST): ${nowKST}${inbodyContext}`;

    // 6. 이미지 다운로드 & base64 변환
    const imageUrls = userMsg.image_urls || [];
    const hasImages = imageUrls.length > 0;
    const imageContents = await downloadAndEncodeImages(supabase, imageUrls);

    // 7. Claude API 메시지 구성
    const currentContent: ClaudeContentBlock[] = [
      ...imageContents,
      {
        type: "text",
        text: userMsg.content
          ? (hasImages ? `사용자의 식사 설명: ${userMsg.content}` : userMsg.content)
          : "사용자가 식사 사진을 보냈습니다. 사진을 분석해주세요.",
      },
    ];

    // 8. Claude API 호출
    const aiText = await callClaudeAPI(systemWithTime, historyMessages, currentContent);

    // 9. 응답 파싱
    const { content, feedback } = parseClaudeResponse(aiText, hasImages);

    // 10. AI 응답을 chat_messages에 저장
    const { data: aiMsg, error: insertError } = await supabase
      .from("chat_messages")
      .insert({
        user_id: userMsg.user_id,
        role: "assistant",
        content,
        feedback,
      })
      .select()
      .single();

    if (insertError) {
      throw { status: 500, message: "분석 결과 저장에 실패했습니다. 다시 시도해주세요.", internal: insertError };
    }

    return new Response(JSON.stringify(aiMsg), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    // 구조화된 에러 (status, message)
    if (error && typeof error === "object" && "status" in error && "message" in error) {
      const structured = error as { status: number; message: string; internal?: unknown };
      return errorResponse(structured.message, structured.status, structured.internal);
    }

    // AbortError (타임아웃)
    if (error instanceof DOMException && error.name === "AbortError") {
      return errorResponse("AI 분석 시간이 초과되었습니다. 다시 시도해주세요.", 504, error);
    }

    // 예상치 못한 에러
    console.error("Unhandled error:", error);
    return errorResponse("식단 분석 중 문제가 발생했습니다. 다시 시도해주세요.", 500, error);
  }
});
