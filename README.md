# G-Chat

**Live now**

- Landing page (Android APK + iPhone Home Screen instructions): https://marketingiqgdartin-dev.github.io/g-chat-app/
- Web app (iPhone: open in Safari, then Add to Home Screen): https://marketingiqgdartin-dev.github.io/g-chat-app/app/
- Android APK: https://github.com/marketingiqgdartin-dev/g-chat-app/releases/download/v1.0.0/g-chat-android.apk

WhatsApp-style messaging for Android and iOS. G-Chat is an Expo Router app with 1:1 and group chats, 24-hour statuses, voice notes and attachments, a full call screen, and client-side end-to-end encryption. Supabase provides Auth, Postgres, Realtime, and Storage. When those env vars are missing, the app opens a seeded demo inbox so every screen works immediately.

## Run it

```bash
npm install
npm run web
```

On a phone, install Expo Go and start the dev server:

```bash
npx expo start
```

Then open the project from Expo Go (Android or iOS). Voice and video calls in Expo Go use simulation mode: ringing, accept/decline, mute, speaker, flip camera, and end all work, and the app does not load `react-native-webrtc`.

For a real peer connection, create a [development build](https://docs.expo.dev/develop/development-builds/introduction/) and start it with native WebRTC enabled:

```bash
npx expo start --dev-client
```

Set `EXPO_PUBLIC_WEBRTC=1` in `.env` before bundling. Metro then resolves `react-native-webrtc` instead of the in-repo stub. Signaling (SDP and ICE) is published on Supabase Realtime channels named `call:{id}` and `inbox:{userId}`.

## Demo mode

With no `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`, the first launch signs you in as Mira Chen and loads chats with Alex, Priya, Jordan, Sam, Leila, plus the Weekend Hikers and Design Review groups. Statuses, a call log, unread badges, and an incoming-call preview are included.

The sign-in screen stays available from Settings → Sign out. Email and phone forms are there for a live project. In demo mode the phone form accepts any 6-digit code. Settings → Reset demo data restores the seed.

Messages in the demo are still sealed with the same X25519 helpers as a live project. Attachment previews stay on-device. A linked Supabase project encrypts file bytes before upload.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. In the SQL editor, run `supabase/migrations/20261202120000_init.sql`. It creates tables, indexes, RLS policies, the Realtime publication, and the `avatars`, `media`, and `status-media` buckets.
3. Copy `.env.example` to `.env` and fill in the project URL and anon key.
4. Restart Expo. Sign up with email or phone OTP. The app generates an X25519 keypair, stores the secret in SecureStore (localStorage on web), and writes the public key onto your profile.

Auth trigger `handle_new_user` inserts the profile row. Turn on phone auth in the Supabase dashboard if you use OTP. If email confirmation is enabled, the sign-up screen waits until you confirm.

### What the database stores

| Table | Purpose |
| --- | --- |
| `profiles` | Name, about, avatar, public key, last seen |
| `conversations` / `conversation_members` | Direct and group chats, admin role, wrapped group keys |
| `messages` | Ciphertext envelopes plus media path metadata |
| `message_receipts` / `message_reactions` | Ticks and emoji reactions |
| `statuses` / `status_views` | Updates that expire after 24 hours |
| `calls` | Call log |

Message bodies are ciphertext. The server cannot read them without a member's secret key, which never leaves the device.

## Scripts

```bash
npm run typecheck
npm run lint
npm test
```

Tests cover X25519 direct messages, group key wrap/unwrap, file encryption, safety numbers, the call state machine, and ICE buffering before a remote description is set.

## Installable Android and iOS builds

`eas.json` defines three profiles:

| Profile | Android | iOS |
| --- | --- | --- |
| `development` | APK, Expo Dev Client | iOS Simulator |
| `preview` | Installable APK (`buildType: apk`), internal distribution | Device `.ipa`, internal distribution |
| `production` | Play Store app bundle | App Store `.ipa` |

```bash
npm run build:android:apk
npm run build:ios:ipa
npm run build:ios:sim
```

These call [EAS Build](https://docs.expo.dev/build/introduction/). Android and iOS device builds need an Expo account. The device `.ipa` also needs an Apple Developer account so EAS can sign it. `npm run build:ios:sim` uses the `development` profile (`ios.simulator: true`) and does not need a signing certificate. This project is built on Linux, which cannot run Xcode, so an `.ipa` is produced by EAS or on a Mac after `npx expo prebuild --platform ios`.

The iOS app id is `app.gchat.mobile`, with camera, microphone, photo library, and save-to-photos usage strings, plus `buildNumber` `1`. `ITSAppUsesNonExemptEncryption` is `false` so a cloud build does not pause on the export form. Before an App Store release, set it to `true` and answer Apple’s encryption questions, because message contents are encrypted on the device.

A local debug APK, after the Android SDK is installed, is:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleDebug
```

The generated `android/` and `ios/` directories are not part of the source archive.

## Project map

```
app/                    Expo Router screens (tabs, chat, status, calls, auth)
src/components/         Chat bubbles, composer, call layer
src/data/               Domain model, demo seed, Supabase API
src/lib/crypto/         tweetnacl X25519 / secretbox helpers
src/lib/calls/          Signaling, WebRTC session, Expo Go stub
src/state/              App provider and call controller
supabase/migrations/    Postgres schema, RLS, realtime, storage
```

## Encryption notes

- Direct chats derive a shared secret with `nacl.box.before` and seal JSON payloads with `secretbox`, so both people can read the transcript.
- Groups generate a random session key. Each member gets a copy sealed with `nacl.box` to their public key.
- The chat header lock opens the safety number (60 digits, order-independent) and each key fingerprint.
- A new device generates a new keypair. Older ciphertext stays unreadable until the keys are restored out of band.
