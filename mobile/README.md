# myTVcal mobile (Expo)

```bash
cd mobile && npm install
npx expo start        # scan the QR code with Expo Go (iOS App Store / Google Play)
```
Talks to https://api.mytvcal.app by default; override with `EXPO_PUBLIC_API_URL` (see `.env.example`).
Native-only features added later (AdMob, push) need a development build (`eas build --profile development`), not Expo Go.
