# 식단 관리 채팅 앱 (MealCoach) 구현 플랜

## 컨셉
카카오톡 1:1 채팅방처럼 AI 트레이너한테 식단 사진/글을 보내면 피드백을 주는 앱.
인바디 데이터는 별도 탭에서 관리. 2~5명이 각자 개인 채팅방에서 사용.

---

## 기술 스택
- **프론트엔드:** React Native (Expo SDK 52, Expo Router)
- **백엔드:** Supabase (Auth, Database, Storage, Edge Functions)
- **AI:** Claude Haiku 4.5 (Vision) — 월 ~$0.87 (5명 기준)
- **언어:** TypeScript
- **총 월 비용:** ~$1 (Android) / ~$9 (iOS 포함, Apple 개발자 비용)

---

## 프로젝트 구조

```
MealCoach/
├── app/                          # Expo Router
│   ├── _layout.tsx               # Root layout (auth guard, providers)
│   ├── index.tsx                 # Entry redirect
│   ├── (auth)/
│   │   ├── _layout.tsx
│   │   └── login.tsx             # 이메일/비밀번호 로그인
│   └── (tabs)/
│       ├── _layout.tsx           # 탭 네비게이터 (채팅 / 인바디 / 프로필)
│       ├── index.tsx             # 💬 채팅 탭 (메인)
│       ├── inbody.tsx            # 📊 인바디 탭
│       └── profile.tsx           # 👤 프로필 탭
│
├── components/
│   ├── chat/                     # 채팅 UI 컴포넌트
│   │   ├── ChatBubble.tsx        # 말풍선 (내 메시지 / AI 메시지)
│   │   ├── ChatInput.tsx         # 하단 입력바 (+버튼, 텍스트, 전송)
│   │   ├── ChatImageBubble.tsx   # 사진 말풍선
│   │   ├── ChatFeedbackCard.tsx  # AI 피드백 카드 (점수, 영양소 등)
│   │   └── TypingIndicator.tsx   # AI 타이핑 중... 애니메이션
│   ├── inbody/
│   │   ├── InBodyCard.tsx        # 인바디 기록 카드
│   │   ├── InBodyForm.tsx        # 수동 입력 폼
│   │   └── InBodyChart.tsx       # 트렌드 차트
│   └── ui/
│       ├── Button.tsx
│       ├── Card.tsx
│       └── LoadingSpinner.tsx
│
├── services/
│   ├── supabase.ts               # Supabase 클라이언트
│   ├── auth.ts                   # 인증 헬퍼
│   ├── chat.ts                   # 채팅 메시지 CRUD
│   ├── inbody.ts                 # 인바디 CRUD
│   └── storage.ts                # 이미지 업로드/다운로드
│
├── hooks/
│   ├── useAuth.ts
│   ├── useChat.ts                # 채팅 메시지 로딩/전송
│   ├── useInBody.ts
│   └── useImagePicker.ts
│
├── types/
│   ├── database.ts
│   ├── chat.ts                   # 채팅 메시지 타입
│   └── inbody.ts
│
├── utils/
│   ├── date.ts                   # 한국 날짜 포맷
│   └── image.ts                  # 이미지 압축
│
├── constants/
│   ├── Colors.ts
│   └── Config.ts
│
├── supabase/
│   ├── migrations/
│   │   └── 001_initial_schema.sql
│   └── functions/
│       └── analyze-meal/
│           └── index.ts          # AI 식단 분석 Edge Function
│
├── app.json
├── package.json
└── tsconfig.json
```

---

## 데이터베이스 스키마

### `profiles` — 사용자 프로필
```sql
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  height_cm NUMERIC(5,1),
  target_calories INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 자동 프로필 생성 트리거 (auth.users INSERT 시)
```

### `chat_messages` — 채팅 메시지 (핵심 테이블)
```sql
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT,                        -- 텍스트 메시지
  image_urls TEXT[] DEFAULT '{}',      -- 사진 Storage 경로들

  -- AI 분석 결과 (role='assistant'일 때만)
  feedback JSONB,                      -- 구조화된 피드백 데이터
  -- { calories, nutrition: {protein_g, carbs_g, fat_g}, score, suggestions, ... }

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_chat_user_created ON public.chat_messages(user_id, created_at DESC);
-- RLS: 각 유저 본인 메시지만 접근 가능
```

### `inbody_entries` — 인바디 기록
```sql
CREATE TABLE public.inbody_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  measured_date DATE NOT NULL,
  weight_kg NUMERIC(5,1),
  muscle_mass_kg NUMERIC(5,1),
  body_fat_pct NUMERIC(4,1),
  bmi NUMERIC(4,1),
  basal_metabolic_rate INTEGER,
  photo_url TEXT,
  ai_analysis JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- RLS: 각 유저 본인 데이터만 접근 가능
```

### Storage 버킷
- `meal-photos` — 식단 사진 (경로: `{user_id}/{date}/{uuid}.jpg`)
- `inbody-photos` — 인바디 사진

---

## 화면별 구현

### 1. 채팅 탭 (메인) — 카카오톡 스타일

**레이아웃:**
```
┌─────────────────────────┐
│  🏋️ AI 코치             │  ← 헤더 (트레이너 이름/아바타)
├─────────────────────────┤
│                         │
│  ┌──────────┐           │  ← AI 말풍선 (왼쪽, 밝은 배경)
│  │ 안녕하세요! 오늘     │
│  │ 식단을 알려주세요 😊 │
│  └──────────┘ 오전 9:00 │
│                         │
│           ┌──────────┐  │  ← 내 말풍선 (오른쪽, 노란색/강조색)
│           │ [사진]    │  │
│           │ 점심:     │  │
│           │ 서브웨이  │  │
│           └──────────┘  │
│                 오후 12:30│
│                         │
│  ┌──────────────────┐   │  ← AI 피드백 카드 (특별한 카드 UI)
│  │ 📊 식단 분석      │   │
│  │ 칼로리: ~450kcal  │   │
│  │ 점수: 7/10        │   │
│  │ ────────────────  │   │
│  │ 👍 채소가 풍부... │   │
│  │ 💡 단백질 보충... │   │
│  └──────────────────┘   │
│                         │
├─────────────────────────┤
│ [+] [메시지 입력...]  📤│  ← 입력바
└─────────────────────────┘
```

**핵심 동작:**
1. 사용자가 사진/글을 보내면 → 내 말풍선으로 표시
2. "AI가 분석 중..." 타이핑 인디케이터 표시
3. Supabase Edge Function 호출 → Claude Haiku 4.5 분석
4. AI 응답이 채팅 말풍선 + 피드백 카드로 표시

**ChatInput (하단 입력바):**
- [+] 버튼: 카메라 / 갤러리 선택
- 텍스트 입력 필드
- 전송 버튼

**ChatBubble 종류:**
- `user` 텍스트 말풍선 (오른쪽, 노란색 계열)
- `user` 이미지 말풍선 (오른쪽, 사진 + 캡션)
- `assistant` 텍스트 말풍선 (왼쪽, 흰색/회색)
- `assistant` 피드백 카드 (왼쪽, 구조화된 카드 UI — 칼로리, 점수, 영양소 바, 제안)

### 2. 인바디 탭

- 인바디 기록 리스트 (최신순)
- 트렌드 차트 (체중, 체지방률, 골격근량 라인 그래프)
- [+] 새 기록 추가 버튼 → 사진 업로드 또는 수동 입력

### 3. 프로필 탭

- 닉네임, 키, 목표 칼로리 설정
- 로그아웃

---

## AI 통합

### Edge Function: `analyze-meal`

**호출 흐름:**
1. 클라이언트: 사진 → Supabase Storage 업로드
2. 클라이언트: `chat_messages` (role='user') 저장
3. 클라이언트: Edge Function 호출 (message_id 전달)
4. Edge Function: 사진 다운로드 → base64 변환 → Claude API 호출
5. Edge Function: AI 응답 → `chat_messages` (role='assistant') 저장
6. 클라이언트: 새 메시지 표시

### AI 시스템 프롬프트 (존댓말 코치 스타일)
```
당신은 전문 PT 트레이너이자 영양 코치입니다.
사용자의 식단 사진과 설명을 분석하여 피드백을 제공합니다.

톤앤매너:
- 존댓말을 사용하되 따뜻하고 친근한 코치 느낌
- "잘하셨어요!", "조금만 더 신경 쓰시면 좋겠어요" 같은 격려 톤
- 카톡 메시지처럼 짧고 읽기 쉽게

반드시 아래 JSON으로만 응답:
{
  "message": "채팅 메시지 (2-3문장, 코치 톤)",
  "identified_foods": ["음식1", "음식2"],
  "estimated_calories": 숫자,
  "nutrition": { "protein_g": 숫자, "carbs_g": 숫자, "fat_g": 숫자, "fiber_g": 숫자 },
  "score": 1~10,
  "strengths": ["장점"],
  "improvements": ["개선점"],
  "suggestions": ["제안"]
}
```

### AI 모델 & 비용
- **모델:** Claude Haiku 4.5 (`claude-haiku-4-5-20250501`)
- **식사 1회 분석:** ~$0.005 (0.5센트)
- **월 예상 (5명, 하루 1회):** ~$0.87

---

## MVP 구현 순서

### Phase 1: 기반 세팅 (Day 1)
1. Expo 프로젝트 초기화 (Expo Router, TypeScript)
2. Supabase 프로젝트 생성 & DB 마이그레이션
3. Storage 버킷 생성
4. Supabase 클라이언트 설정
5. Auth 플로우 (로그인 화면)

### Phase 2: 채팅 UI (Day 2-3)
6. 채팅 화면 레이아웃 (카카오톡 스타일)
7. ChatBubble 컴포넌트 (내 메시지 / AI 메시지)
8. ChatInput 컴포넌트 (사진 + 텍스트 입력)
9. 메시지 리스트 (FlatList, 역순 스크롤)
10. 이미지 선택 & 업로드

### Phase 3: AI 연동 (Day 4)
11. Edge Function `analyze-meal` 구현
12. 클라이언트 → Edge Function 호출
13. AI 피드백 카드 UI
14. 타이핑 인디케이터

### Phase 4: 인바디 & 프로필 (Day 5-6)
15. 인바디 기록 화면 (리스트 + 입력 폼)
16. 인바디 트렌드 차트
17. 프로필 설정 화면

### Phase 5: 마무리 (Day 7)
18. 이미지 압축 (클라이언트, 1024px max)
19. 에러 핸들링 & 로딩 상태
20. UI 다듬기

---

## 핵심 의존성
```
expo, expo-router, expo-image-picker, expo-image-manipulator
@supabase/supabase-js, @react-native-async-storage/async-storage
react-native-chart-kit, react-native-svg, date-fns
```

---

## 검증 방법
1. `npx expo start`로 로컬 실행 (Expo Go 또는 dev client)
2. 로그인 → 채팅 화면에서 사진+글 전송 → AI 피드백 수신 확인
3. 인바디 탭에서 기록 추가/조회/차트 확인
4. Supabase 대시보드에서 데이터 확인
