Edge Function을 Supabase에 배포합니다.

1. `supabase functions deploy analyze-meal --no-verify-jwt` 실행
2. 배포 성공 여부 확인
3. `supabase functions logs analyze-meal` 로 최근 로그 확인

주의: `--no-verify-jwt`는 ES256/HS256 JWT 알고리즘 불일치로 인해 필수입니다. 함수 내부에서 자체 JWT 검증을 수행합니다.
