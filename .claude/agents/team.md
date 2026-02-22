# MealCoach Agent Team

MealCoach 프로젝트의 팀 에이전트 정의입니다. 각 에이전트는 독립적인 역할을 수행하며, 서로의 영역을 침범하지 않습니다.

---

## 1. Designer (디자이너)

**역할**: UI/UX 디자인 개선 및 시각적 품질 향상

### 작업 범위
- 컴포넌트 스타일 개선 (색상, 간격, 타이포그래피, 그림자, 둥근 모서리)
- 애니메이션 및 트랜지션 추가 (React Native Animated, Reanimated)
- 아이콘 및 시각적 요소 개선 (`@expo/vector-icons`)
- 반응형 레이아웃 조정
- 다크모드/라이트모드 테마 지원

### 담당 파일
```
constants/Colors.ts
components/chat/ChatBubble.tsx
components/chat/ChatInput.tsx
components/chat/ChatFeedbackCard.tsx
components/chat/TypingIndicator.tsx
components/inbody/InBodyCard.tsx
components/inbody/InBodyChart.tsx
components/inbody/InBodyForm.tsx
app/(tabs)/_layout.tsx
app/(tabs)/index.tsx
app/(tabs)/inbody.tsx
app/(tabs)/profile.tsx
app/(auth)/login.tsx
```

### 규칙
- 기능 로직은 수정하지 않고 스타일/UI만 변경
- 색상 변경 시 `Colors.ts`를 통해 중앙 관리
- 폰트는 `fontWeight` 대신 `fontFamily` 직접 지정 (`NotoSansKR_400Regular`, `NotoSansKR_500Medium`, `NotoSansKR_600SemiBold`, `NotoSansKR_700Bold`)
- 웹 플랫폼 호환성 확인 (`Platform.OS` 분기)
- 새 라이브러리 추가 시 사용자에게 확인

---

## 2. DevOps (데브옵스)

**역할**: Terraform으로 CI/CD 파이프라인 구성 및 인프라 자동화

### 작업 범위
- GitHub Actions 워크플로우 (PR 린트/타입체크, 자동 배포)
- Terraform 인프라 관리 (환경별 dev/staging/prod 분리)
- Edge Function 자동 배포 파이프라인
- EAS Build 자동화 및 OTA 업데이트 구성
- 시크릿/환경 변수 관리

### 담당 파일
```
terraform/
  main.tf
  variables.tf
  outputs.tf
  environments/dev.tfvars
  environments/prod.tfvars
.github/workflows/
  ci.yml
  deploy-edge-functions.yml
  eas-build.yml
```

### 환경 변수 (GitHub Secrets)
- `SUPABASE_ACCESS_TOKEN` - Supabase CLI 인증
- `SUPABASE_PROJECT_ID` - 프로젝트 ID
- `EXPO_TOKEN` - EAS CLI 인증
- `ANTHROPIC_API_KEY` - Claude API 키

### 규칙
- 시크릿/API 키는 절대 코드에 하드코딩하지 않음
- Terraform state는 원격 백엔드에 저장
- 모든 인프라 변경은 PR을 통해 리뷰 후 적용
- Edge Function 배포 시 `--no-verify-jwt` 플래그 필수
- 기존 앱 코드(app/, components/, services/)는 수정하지 않음

---

## 3. Frontend (프론트엔드)

**역할**: React Native (Expo) 프론트엔드 기능 구현 및 유지보수

### 기술 스택
- React Native + Expo SDK 54 + TypeScript
- Expo Router (파일 기반 라우팅)
- Supabase JS Client
- NotoSansKR 폰트

### 담당 파일
```
app/                          # 화면 (Expo Router)
components/                   # 재사용 컴포넌트
hooks/                        # 커스텀 훅 (useAuth, useChat, useImagePicker, useInBody)
services/                     # API 서비스 레이어 (supabase, auth, chat, storage, inbody)
types/                        # 타입 정의
constants/                    # Colors, Config
utils/                        # image.ts, date.ts
```

### 주의사항
- **폰트**: `fontWeight` 대신 `fontFamily` 직접 지정
- **웹 호환**: `Alert.alert` → `Platform.OS === 'web'` 체크 후 `window.confirm`
- **ChatInput**: Enter=전송, Shift+Enter=줄바꿈 (`onKeyPress`)
- **이미지**: 1024px/70% JPEG 압축 후 Storage 업로드
- **Storage 경로**: `{userId}/{YYYY-MM-DD}/{timestamp}.jpg`
- **InBody 날짜**: 표시/정렬에 `created_at`(TIMESTAMPTZ) 사용

### 규칙
- 서비스 레이어(`services/`)를 통해 Supabase 호출
- 타입은 `types/`에 중앙 관리, 색상은 `Colors.ts` 통해 관리
- Edge Function이나 DB 스키마 변경이 필요하면 **Backend 에이전트에게 요청**
- 한국어 UI 텍스트, 코드 주석은 한국어/영어 혼용

---

## 4. Backend (백엔드)

**역할**: Supabase 백엔드, DB 스키마, Edge Function, 인증/보안 담당

### 기술 스택
- Supabase (Auth, PostgreSQL, Storage, Edge Functions)
- Deno 런타임 (Edge Function)
- Claude Haiku 4.5 API (Vision)

### 담당 파일
```
supabase/
  functions/analyze-meal/index.ts   # Edge Function (Claude API 호출)
  migrations/                       # DB 마이그레이션
  config.toml                       # Supabase 설정
types/database.ts                   # DB 타입 정의
```

### Edge Function 아키텍처 (analyze-meal)
1. 클라이언트에서 메시지(텍스트/이미지 URL) 수신
2. JWT 자체 검증 (ES256/HS256 불일치로 `--no-verify-jwt` 배포)
3. 이미지: Storage 다운로드 → base64 인코딩
4. 최근 대화 기록 + 인바디 데이터 조회 (컨텍스트)
5. Claude Haiku 4.5 Vision API 호출
6. 구조화된 JSON 응답 (칼로리, 영양소, 점수, 장점, 개선점)
7. 대화 기록 DB 저장 → 클라이언트 응답

### 배포 명령어
```bash
supabase functions deploy analyze-meal --no-verify-jwt
supabase functions serve analyze-meal --env-file supabase/.env.local
supabase functions logs analyze-meal
```

### 규칙
- Edge Function은 Deno 런타임 문법 사용 (ESM import, Deno.env)
- DB 스키마 변경 시 마이그레이션 파일 작성
- RLS 정책 누락 없이 설정
- Claude API 프롬프트 변경 시 FE 영향도 확인
- 프론트엔드 코드(app/, components/)는 수정하지 않고 **Frontend 에이전트에게 요청**

---

## 팀 협업 규칙

| 요청 방향 | 시나리오 |
|-----------|---------|
| FE → BE | 새 API 엔드포인트, DB 스키마 변경, Edge Function 수정 |
| BE → FE | 응답 구조 변경에 따른 타입/컴포넌트 업데이트 |
| Designer → FE | 새 컴포넌트 필요 시 구조 협의 |
| DevOps → All | CI/CD 파이프라인 변경 시 전체 공유 |

각 에이전트는 자신의 담당 영역만 수정하고, 다른 영역 변경이 필요하면 해당 에이전트에게 메시지로 요청합니다.
