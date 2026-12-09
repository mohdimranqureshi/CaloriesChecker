# CalorieCheck

Android and iOS app (Expo SDK 58, Expo Router) that estimates the calories and macros of a meal from a photo. Take a picture or upload one from your gallery and get a per-item breakdown (calories, protein, carbs, fat), with scan history and a daily total.

## How it works

- `expo-image-picker` captures or selects the photo.
- The photo is sent to the Google Gemini API (`generateContent`, model set in [src/services/gemini.ts](src/services/gemini.ts)), either directly with a user key or through the backend proxy in [server/](server), which returns structured nutrition data.
- Results and photos are stored on-device only (`expo-file-system`); a user-supplied API key is stored with `expo-secure-store`.

## Gemini API key (read this before publishing)

Anything compiled into an app can be extracted by its users, so **release builds never contain a Gemini key**. There are three modes:

| Mode | When | How |
| --- | --- | --- |
| Backend proxy (recommended for releases) | Users never enter a key | Deploy [server/worker.js](server/worker.js), set `EXPO_PUBLIC_PROXY_URL` |
| Dev key | Local development only | Set `EXPO_PUBLIC_GEMINI_API_KEY` in `.env.local`; it is stripped from release bundles unless you also set `EXPO_PUBLIC_EMBED_GEMINI_KEY=true` (insecure, anyone can extract it from the app) |
| Bring your own key | No backend | Each user pastes a key in the Settings tab (kept in secure storage on phones) |

### Deploy the proxy (Cloudflare Workers)

```bash
cd server
npx wrangler login
npx wrangler secret put GEMINI_API_KEY      # paste your key; it never enters the app
npx wrangler deploy                         # prints https://caloriecheck-proxy.<you>.workers.dev
```

Then set the URL for each EAS environment (it is not a secret):

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_PROXY_URL --value https://caloriecheck-proxy.<you>.workers.dev --environment production --visibility plaintext
```

The proxy only accepts an image (size and type checked), holds the prompt itself, and hides upstream error details. Before launch also:
- Add a Cloudflare rate-limiting rule for the worker route (per-IP request limit) and a budget alert in Google Cloud.
- Restrict the Gemini key to the Generative Language API.
- For stronger abuse protection, add device attestation (Play Integrity / App Attest) to the proxy.
- If you ship the web build, set `ALLOWED_ORIGIN` in [server/wrangler.toml](server/wrangler.toml) to your site's origin.

## Run it

```bash
npm install
npx expo start
```

Open it in Expo Go (scan the QR code) on a physical device. The iOS simulator has no camera, so use **Upload** there.

Then go to **Scan** and take or upload a photo of food.

## Build for stores

```bash
npx eas-cli@latest build --profile preview --platform android   # installable APK
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform all
```

Bundle IDs are `com.caloriecheck.app` in [app.json](app.json); change them to your own before publishing.

## Production note

Photos are sent to Google Gemini (directly or via your proxy). Say so in your privacy policy and the stores' data-safety forms.

## Scripts

- `npm run lint`: ESLint
- `npx tsc --noEmit`: type check
