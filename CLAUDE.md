# MealCoach

AI 기반 식단 코칭 앱. 식사 사진/텍스트를 보내면 Claude Haiku 4.5가 영양 분석 피드백을 제공.

## Tech Stack

- **Frontend**: React Native (Expo SDK 54) + TypeScript, Expo Router
- **Backend**: Supabase (Auth, PostgreSQL, Storage, Edge Functions)
- **AI**: Claude Haiku 4.5 (Vision) - Supabase Edge Function에서 호출
- **State**: React Hooks (useState, useCallback, useEffect)

## Project Structure

```
app/                  # Expo Router 화면
  (auth)/login.tsx    # 로그인
  (tabs)/index.tsx    # 채팅 (메인)
  (tabs)/inbody.tsx   # 인바디 기록
  (tabs)/profile.tsx  # 프로필
components/chat/      # ChatBubble, ChatInput, ChatFeedbackCard, TypingIndicator
components/inbody/    # InBodyCard, InBodyChart, InBodyForm
services/             # supabase.ts, auth.ts, chat.ts, storage.ts, inbody.ts
hooks/                # useAuth, useChat, useImagePicker, useInBody
types/                # chat.ts, database.ts, inbody.ts
constants/            # Colors.ts, Config.ts
utils/                # image.ts (압축), date.ts (포맷)
supabase/functions/analyze-meal/  # Deno Edge Function (Claude API 호출)
supabase/migrations/              # DB 스키마
```

## Commands

```bash
npm start            # Expo 개발 서버
npm run ios          # iOS 시뮬레이터
npm run android      # Android 에뮬레이터
npm run web          # 웹 브라우저

# Supabase Edge Function
supabase functions deploy analyze-meal --no-verify-jwt
supabase functions serve analyze-meal --env-file supabase/.env.local

# EAS Build
eas build --platform android --profile preview   # Android APK
eas build --platform ios --profile preview        # iOS (Apple Developer 계정 필요)
```

## Environment Variables

### Client (.env.local)
- `EXPO_PUBLIC_SUPABASE_URL` - Supabase 프로젝트 URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY` - Supabase anon key

### Edge Function (supabase secrets)
- `ANTHROPIC_API_KEY` - Claude API 키
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY` - 자동 주입

## Key Architecture Decisions

- **이미지 처리**: 클라이언트에서 1024px/70% JPEG 압축 후 Supabase Storage 업로드. Edge Function에서 다시 다운로드하여 base64 인코딩 후 Claude Vision에 전달
- **인증**: Supabase Auth (이메일+비번). RLS로 DB/Storage 보안. Edge Function에서 JWT 검증
- **AI 응답**: 구조화된 JSON (칼로리, 영양소, 점수, 장점, 개선점 등) → ChatFeedbackCard로 렌더링

## Gotchas & 주의사항

### Edge Function 배포
- **`--no-verify-jwt` 필수**: Supabase Edge Function은 기본적으로 ES256 JWT를 기대하지만, `supabase-js` 클라이언트는 HS256 토큰을 보냄. 알고리즘 불일치로 인증 실패하므로 `--no-verify-jwt`로 배포하고 함수 내부에서 자체 JWT 검증 수행

### 폰트 시스템
- `@expo-google-fonts/noto-sans-kr` 사용
- `_layout.tsx`에서 400/500/600/700 로드
- `fontWeight` 대신 `fontFamily`로 직접 지정:
  - `NotoSansKR_400Regular`, `NotoSansKR_500Medium`, `NotoSansKR_600SemiBold`, `NotoSansKR_700Bold`

### Web 플랫폼
- `Alert.alert` 콜백이 웹에서 동작 안함 → `Platform.OS === 'web'` 체크 후 `window.confirm` 사용
- ChatInput: Enter=전송, Shift+Enter=줄바꿈 (`onKeyPress`로 처리)

### InBody 날짜 처리
- `measured_date`(DATE 타입)는 UTC 기준이라 한국 시간 기준으로 날짜가 밀림
- 표시에는 `created_at`(TIMESTAMPTZ) 사용, 정렬도 `created_at DESC` 단일 기준

### 에러 핸들링
- `supabase.functions.invoke` 실패 시 `data`가 null, 실제 에러는 `error.context`에 있음
- 에러 메시지는 한국어로 사용자 친화적으로 표시

## Edge Function 로그 확인

```bash
# 로컬 개발 시 - 터미널에 직접 출력
supabase functions serve analyze-meal --env-file supabase/.env.local

# 배포된 함수 로그
supabase functions logs analyze-meal

# Supabase Dashboard에서도 확인 가능:
# Project > Edge Functions > analyze-meal > Logs
```

## Conventions

- 한국어 UI 텍스트, 코드 주석은 한국어/영어 혼용
- 카카오톡 스타일 채팅 인터페이스
- Colors.ts에 테마 색상 중앙 관리
- Storage 경로: `{userId}/{YYYY-MM-DD}/{timestamp}.jpg`
