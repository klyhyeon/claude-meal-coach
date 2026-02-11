// Supabase Edge Function: analyze-meal
// 식단 사진/글을 Claude Haiku 4.5로 분석하여 피드백 제공
// v5: base64 인코딩 수정 + 에러 처리 개선

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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

주의사항:
- 칼로리는 한국 식약처 기준 일반적인 1인분 기준으로 추정
- 사진이 불명확한 경우 가능한 범위에서 추정하고 message에서 언급
- 사진 분석 시에만 JSON, 일반 대화에는 텍스트로 응답`;

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // JWT 인증: Authorization 헤더에서 토큰 추출 후 사용자 확인
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "로그인이 필요합니다. 다시 로그인해주세요." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await authClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: "인증이 만료되었습니다. 다시 로그인해주세요." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { message_id } = await req.json();
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 1. 사용자 메시지 조회 (본인 메시지만)
    const { data: userMsg, error: fetchError } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("id", message_id)
      .eq("user_id", user.id)
      .single();

    if (fetchError || !userMsg) {
      return new Response(JSON.stringify({ error: "메시지를 찾을 수 없습니다. 다시 시도해주세요." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. 최근 대화 기록 조회 (현재 메시지 이전 20개)
    const { data: historyRows } = await supabase
      .from("chat_messages")
      .select("role, content, feedback, image_urls, created_at")
      .eq("user_id", user.id)
      .lt("created_at", userMsg.created_at)
      .order("created_at", { ascending: false })
      .limit(20);

    // 한국 시간 포맷 헬퍼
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

    // 현재 시각(KST) 정보를 시스템에 전달
    const nowKST = formatKST(new Date().toISOString());

    // 최근 인바디 기록 조회 (최대 5개)
    const { data: inbodyRows } = await supabase
      .from("inbody_entries")
      .select("weight_kg, muscle_mass_kg, body_fat_pct, bmi, basal_metabolic_rate, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5);

    let inbodyContext = "";
    if (inbodyRows && inbodyRows.length > 0) {
      const lines = inbodyRows.reverse().map((r: any) => {
        const date = formatKST(r.created_at);
        const parts = [];
        if (r.weight_kg) parts.push(`체중 ${r.weight_kg}kg`);
        if (r.muscle_mass_kg) parts.push(`골격근량 ${r.muscle_mass_kg}kg`);
        if (r.body_fat_pct) parts.push(`체지방률 ${r.body_fat_pct}%`);
        if (r.bmi) parts.push(`BMI ${r.bmi}`);
        if (r.basal_metabolic_rate) parts.push(`기초대사량 ${r.basal_metabolic_rate}kcal`);
        return `[${date}] ${parts.join(" / ")}`;
      });
      inbodyContext = `\n\n사용자 최근 인바디 기록:\n${lines.join("\n")}`;
    }

    // 대화 기록을 Claude messages 형식으로 변환 (시간순 정렬)
    // Claude API는 user/assistant가 반드시 교대해야 하므로 연속 동일 role은 병합
    const historyMessages: any[] = [];
    for (const row of (historyRows || []).reverse()) {
      let text = "";
      if (row.role === "user") {
        const time = formatKST(row.created_at);
        const msg = row.content || "(사진 전송)";
        const imageNote = row.image_urls?.length > 0 ? ` [사진 ${row.image_urls.length}장 첨부]` : "";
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

      // 이전 메시지와 같은 role이면 병합 (Claude API alternating role 요구사항)
      const last = historyMessages[historyMessages.length - 1];
      if (last && last.role === row.role) {
        last.content += "\n" + text;
      } else {
        historyMessages.push({ role: row.role, content: text });
      }
    }

    // 3. 현재 메시지 이미지 다운로드 & base64 변환
    const imageContents: any[] = [];
    const hasImages = (userMsg.image_urls || []).length > 0;
    for (const photoPath of userMsg.image_urls || []) {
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
        imageContents.push({
          type: "image",
          source: { type: "base64", media_type: "image/jpeg", data: base64 },
        });
      } catch (imgErr) {
        console.error("Image processing error:", photoPath, imgErr);
        continue;
      }
    }

    // 4. Claude API 호출 (대화 기록 + 현재 메시지)
    const currentContent: any[] = [
      ...imageContents,
      {
        type: "text",
        text: userMsg.content
          ? (hasImages ? `사용자의 식사 설명: ${userMsg.content}` : userMsg.content)
          : "사용자가 식사 사진을 보냈습니다. 사진을 분석해주세요.",
      },
    ];

    const systemWithTime = `${SYSTEM_PROMPT}\n\n현재 시각(KST): ${nowKST}${inbodyContext}`;

    const requestBody = {
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: systemWithTime,
      messages: [
        ...historyMessages,
        { role: "user", content: currentContent },
      ],
    };

    console.log("Claude API request:", JSON.stringify({
      model: requestBody.model,
      historyCount: historyMessages.length,
      imageCount: imageContents.length,
      hasImages,
      textContent: currentContent[currentContent.length - 1].text?.substring(0, 100),
    }));

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify(requestBody),
    });

    if (!claudeResponse.ok) {
      const errBody = await claudeResponse.text();
      console.error("Claude API error:", claudeResponse.status, errBody);
      let userMessage: string;
      if (claudeResponse.status === 429) {
        userMessage = "분석 요청이 많아 잠시 밀리고 있어요. 1분 후 다시 보내주세요.";
      } else if (claudeResponse.status === 401 || claudeResponse.status === 403) {
        userMessage = "AI 서비스 연결에 문제가 있습니다. 관리자에게 문의해주세요.";
      } else if (claudeResponse.status >= 500) {
        userMessage = "AI 서버가 일시적으로 불안정합니다. 잠시 후 다시 시도해주세요.";
      } else {
        userMessage = "식단 분석 중 문제가 발생했습니다. 다시 시도해주세요.";
      }
      throw new Error(userMessage);
    }

    const aiResult = await claudeResponse.json();
    const aiText = aiResult.content[0].text;

    // 응답 파싱: JSON(식단 분석) vs 일반 텍스트(대화)
    let content: string;
    let feedback: any = null;

    try {
      const jsonStr = aiText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      const parsed = JSON.parse(jsonStr);
      // JSON 파싱 성공 + message 필드 존재 → 식단 분석 응답
      if (parsed.message && parsed.identified_foods) {
        feedback = parsed;
        content = parsed.message;
      } else {
        // JSON이지만 식단 분석 형식이 아님 → 텍스트로 처리
        content = aiText.trim();
      }
    } catch {
      // JSON 파싱 실패 → 일반 대화 텍스트
      content = aiText.trim();
    }

    // 5. AI 응답을 chat_messages에 저장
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

    if (insertError) throw new Error("분석 결과 저장에 실패했습니다. 다시 시도해주세요.");

    return new Response(JSON.stringify(aiMsg), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Edge function error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "식단 분석 중 문제가 발생했습니다. 다시 시도해주세요." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
