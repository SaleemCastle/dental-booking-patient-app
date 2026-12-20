# Dental Booking Patient App

Dedicated Expo SDK 58 / React Native app for patient and verified guardian access. The staff Next.js application and its Sanctum cookie session are intentionally separate.

## Local setup

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_PATIENT_API_URL` to the patient API origin for the environment.
2. Run `npm install` and `npx expo start`.
3. For secure storage, create an iOS or Android development build; Expo Go is suitable only for basic UI checks.

The API origin is public application configuration, not a secret. Never add API credentials, patient data or signing keys to `EXPO_PUBLIC_*` variables or the app bundle.

## M1 scope

M1 implements patient sign-in, generic account recovery request, secure bearer-session persistence and rotation, current-session revocation, linked clinic and patient selection, and guarded app routes. Clinic and patient selectors display only server-authorized relationships. Every API request remains subject to live backend authorization. Invitation delivery and password-recovery delivery are disabled until a clinic configures an approved provider.

The API contract source is `SaleemCastle/dental-booking-api/docs/openapi.yaml` and backend evidence is `docs/p7-m1-backend-feature-coverage.md`. App behavior and remote endpoints are not mocked as a substitute for server authorization.

## Verification

- `npx tsc --noEmit`
- `npx expo lint`
- `npx expo-doctor`
- `npx expo install --check`

Device smoke should cover sign-in, app restart/session rotation, logout, expired/revoked token handling, deep links before and after authentication, and clinic/dependent selection using synthetic accounts only.
