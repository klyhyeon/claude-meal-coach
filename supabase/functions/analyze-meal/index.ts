// Supabase Edge Function: analyze-meal
// 식단 사진/글을 Claude Haiku 4.5로 분석하여 피드백 제공

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SYSTEM_PROMPT = `당신은 전문 PT 트레이너이자 영양 코치입니다.
사용자의 식단 사진과 설명을 분석하여 피드백을 제공합니다.

톤앤매너:
- 존댓말을 사용하되 따뜻하고 친근한 코치 느낌
- "잘하셨어요!", "조금만 더 신경 쓰시면 좋겠어요" 같은 격려 톤
- 카톡 메시지처럼 짧고 읽기 쉽게
- 한국 음식(김치찌개, 비빔밥, 제육볶음 등)에 정통할 것

반드시 아래 JSON 형식으로만 응답하세요:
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

주의사항:
- 칼로리는 한국 식약처 기준 일반적인 1인분 기준으로 추정
- 사진이 불명확한 경우 가능한 범위에서 추정하고 message에서 언급
- JSON만 응답, 다른 텍스트 없이`;

serve(async (req) => {
  // CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { message_id } = await req.json();
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // 1. 사용자 메시지 조회
    const { data: userMsg, error: fetchError } = await supabase
      .from("chat_messages")
      .select("*")
      .eq("id", message_id)
      .single();

    if (fetchError || !userMsg) {
      return new Response(JSON.stringify({ error: "Message not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. 이미지 다운로드 & base64 변환
    const imageContents: any[] = [];
    for (const photoPath of userMsg.image_urls || []) {
      const { data: fileData, error: dlError } = await supabase.storage
        .from("meal-photos")
        .download(photoPath);
      if (dlError || !fileData) continue;

      const buffer = await fileData.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(buffer)));
      imageContents.push({
        type: "image",
        source: { type: "base64", media_type: "image/jpeg", data: base64 },
      });
    }

    // 3. Claude API 호출
    const userContent: any[] = [
      ...imageContents,
      {
        type: "text",
        text: userMsg.content
          ? `사용자의 식사 설명: ${userMsg.content}`
          : "사용자가 식사 사진을 보냈습니다. 사진을 분석해주세요.",
      },
    ];

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20250501",
        max_tokens: 1024,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: userContent }],
      }),
    });

    if (!claudeResponse.ok) {
      const errText = await claudeResponse.text();
      console.error("Claude API error:", errText);
      throw new Error(`Claude API error: ${claudeResponse.status}`);
    }

    const aiResult = await claudeResponse.json();
    const aiText = aiResult.content[0].text;
    const feedback = JSON.parse(aiText);

    // 4. AI 응답을 chat_messages에 저장
    const { data: aiMsg, error: insertError } = await supabase
      .from("chat_messages")
      .insert({
        user_id: userMsg.user_id,
        role: "assistant",
        content: feedback.message,
        feedback: feedback,
      })
      .select()
      .single();

    if (insertError) throw insertError;

    return new Response(JSON.stringify(aiMsg), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Edge function error:", error);
    return new Response(
      JSON.stringify({ error: error.message || "분석 중 오류가 발생했습니다." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
