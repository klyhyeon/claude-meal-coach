EAS Build를 실행합니다. 사용자에게 플랫폼과 프로필을 확인한 후 빌드를 시작합니다.

빌드 옵션:
- **Android APK (preview)**: `eas build --platform android --profile preview`
- **iOS (preview)**: `eas build --platform ios --profile preview` (Apple Developer 계정 필요)
- **Android (production)**: `eas build --platform android --profile production`
- **iOS (production)**: `eas build --platform ios --profile production`

빌드 완료 후:
- Android: QR코드/링크로 APK 다운로드 → 폰에 설치
- iOS: TestFlight 또는 Ad Hoc 배포
