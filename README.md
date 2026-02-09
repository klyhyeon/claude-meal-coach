# MealCoach - AI 식단 코치 앱

카카오톡 채팅 스타일로 AI 트레이너에게 식단 사진/글을 보내면 영양 피드백을 받는 앱.

## 기술 스택

- React Native (Expo SDK 54)
- Supabase (Auth, DB, Storage, Edge Functions)
- Claude Haiku 4.5 (Vision AI)
- TypeScript

## 실행 순서

### 1. Supabase 프로젝트 설정

Supabase 대시보드(https://supabase.com/dashboard)에서:

**1-1. DB 스키마 생성**

SQL Editor > New Query에서 `supabase/migrations/001_initial_schema.sql` 내용을 복사 붙여넣기하고 Run.

**1-2. Storage 버킷 생성**

Storage 메뉴에서 두 개의 버킷을 Private으로 생성:
- `meal-photos`
- `inbody-photos`

**1-3. Storage 정책 설정**

각 버킷의 Policies에서 다음 정책을 추가:

meal-photos 버킷:
```sql
-- SELECT (읽기)
CREATE POLICY "Users can view own meal photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'meal-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- INSERT (업로드)
CREATE POLICY "Users can upload own meal photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'meal-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

-- DELETE (삭제)
CREATE POLICY "Users can delete own meal photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'meal-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
```

inbody-photos 버킷도 동일하게 (`meal-photos` -> `inbody-photos`로 변경).

**1-4. Auth 설정**

Authentication > Settings:
- Email 확인 끄기 (개발 편의)

Authentication > Users에서 테스트 사용자 생성 (이메일 + 비밀번호).

### 2. Supabase CLI 설치 & Edge Function 배포

```bash
# Supabase CLI 설치
npm install -g supabase

# 프로젝트 연결
supabase login
supabase link --project-ref ymzglakqtobfswbwbeon

# Edge Function 환경변수 등록
supabase secrets set ANTHROPIC_API_KEY=sk-ant-your-key-here

# Edge Function 배포
supabase functions deploy analyze-meal
```

### 3. 앱 실행

```bash
# 의존성 설치 (이미 완료됐다면 생략)
cd MealCoach
npm install

# 개발 서버 시작
npm start
```

Expo Go 앱에서 QR 코드를 스캔하면 앱이 실행됨.

### 4. 테스트

1. 로그인 화면에서 1-4에서 만든 테스트 계정으로 로그인
2. 채팅 탭에서 식사 사진 + 설명 전송
3. AI 코치의 피드백 확인
4. 인바디 탭에서 체성분 기록 추가
5. 프로필 탭에서 닉네임/키/목표칼로리 설정

## 환경변수

### 클라이언트 (.env.local)

```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### Edge Function (supabase secrets)

```bash
supabase secrets set ANTHROPIC_API_KEY=sk-ant-xxxxx
```

`SUPABASE_URL`과 `SUPABASE_SERVICE_ROLE_KEY`는 Edge Function에서 자동으로 사용 가능 (별도 설정 불필요).

## 프로젝트 구조

```
MealCoach/
├── app/                    # 화면 (Expo Router)
│   ├── (auth)/login.tsx    # 로그인
│   └── (tabs)/
│       ├── index.tsx       # 채팅 (메인)
│       ├── inbody.tsx      # 인바디 기록
│       └── profile.tsx     # 프로필
├── components/
│   ├── chat/               # 채팅 UI (말풍선, 입력바, 피드백카드)
│   └── inbody/             # 인바디 UI (카드, 차트, 폼)
├── services/               # Supabase API 호출
├── hooks/                  # React 훅 (useAuth, useChat, useInBody)
├── types/                  # TypeScript 타입
├── supabase/
│   ├── migrations/         # DB 스키마
│   └── functions/          # Edge Functions (AI 분석)
└── constants/              # 색상, 설정
```

## 비용

| 항목 | 비용 |
|------|------|
| Supabase | 무료 |
| Claude API (5명, 하루 1회) | ~$1/월 |
| Apple Developer (iOS) | $99/년 (선택) |
