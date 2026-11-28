# MASTI FIGHT 3D

Android-compatible 3D cartoon fighting game built with React, TypeScript, Tailwind CSS, and Three.js.

---

## मुख्य फीचर्स (Features)

- **Close Third-Person Camera**: कैरेक्टर्स मोबाइल स्क्रीन पर बड़े और साफ दिखते हैं, स्मूथ कैमरा फॉलो और रोटेशन के साथ (बिना किसी झटके/शेकिंग के)।
- **Responsive Mobile Virtual Joystick (Left Side)**: 360-डिग्री स्मूथ मूवमेंट, कॉन्फ़िगरेबल डेड-ज़ोन, और मल्टी-टच सपोर्ट।
- **5 Action Buttons (Right Side)**: `ATTACK`, `JUMP`, `RUN`, `BLOCK`, `DODGE` — जॉयस्टिक के साथ एक ही समय में काम करते हैं।
- **9 Cartoon Characters**: Husband, Wife, Boyfriend, Girlfriend, Brother, Sister, Boss, Employee, Young Boy।
- **5 Matching 3D Environments**: Indian-Style Home, Beautiful Garden, Neighborhood Playground, Modern Office, Fun Playground Arena।
- **Online 1-vs-1 Multiplayer**: Firebase Anonymous Login, 6-digit Create/Join Room, live fighter movement/state और hit/health event sync। Online के लिए इंटरनेट और Firebase Rules जरूरी हैं। Offline VS AI और Arcade अलग से चलते हैं।
- **AdMob Ready**: प्लेसहोल्डर Ad IDs के साथ सेफ मॉड्यूल (बिना क्रैश हुए चलता है)।

---

## आसान हिंदी सेटअप गाइड (Simple Hindi Setup Guide)

### 1. अपने कंप्यूटर / लैपटॉप पर चलाएं
1. प्रोजेक्ट ZIP (`MASTI_FIGHT_3D_NEW.zip`) को अनज़िप (extract) करें।
2. टर्मिनल (Terminal / CMD) में प्रोजेक्ट फोल्डर खोलें और कमांड चलाएं:
   ```bash
   npm install
   npm run dev
   ```
3. ब्राउज़र में `http://localhost:3000` खोलें।

### 2. वेब बिल्ड (dist फोल्डर) अपडेट करने के लिए
अगर आप कोड में कोई बदलाव करते हैं, तो नया बिल्ड बनाने के लिए चलाएं:
```bash
npm run build
```

---

## Code On The Go से Android APK कैसे बनाएं (Step-by-Step)

इस प्रोजेक्ट में `android/` फोल्डर पहले से तैयार है और `android/app/src/main/assets/public/` में वेब बिल्ड भी शामिल है।

1. अपने Android फोन में **Code On The Go** ऐप इंस्टॉल करें और खोलें।
2. `MASTI_FIGHT_3D_NEW.zip` को अपने फोन के किसी फोल्डर (जैसे `Download/MastiFight3D`) में extract करें।
3. Code On The Go में **"Open Existing Project"** चुनें और extract किए गए फोल्डर के अंदर मौजूद **`android`** फोल्डर को सेलेक्ट करें।
4. Gradle sync पूरा होने का इंतज़ार करें (पहली बार इंटरनेट चालू रखें ताकि AndroidX और WebKit लाइब्रेरी डाउनलोड हो सकें)।
5. ऊपर दिए **Run / Build APK** बटन पर टैप करें।
6. बिल्ड पूरा होने के बाद `android/app/build/outputs/apk/debug/app-debug.apk` बन जाएगी — इसे इंस्टॉल करके खेलें!

> **नोट**: अगर आपने React कोड (`src/`) में बदलाव किया है, तो कंप्यूटर या Termux पर `npm run build` चलाकर नए `dist/` फोल्डर की फाइलें `android/app/src/main/assets/public/` में कॉपी करें, फिर APK बिल्ड करें।

---

## मैनुअल सेटअप चेकलिस्ट (Manual Setup Required for Optional Services)

1. **Firebase Realtime Database (Online Multiplayer)**:
   - इस ZIP में `.env` में Firebase Web config पहले से भरा है। ये client-side public config values हैं; Admin SDK/service-account key कभी न डालें।
   - Firebase Console → Authentication → Sign-in method में **Anonymous** enabled होना चाहिए।
   - Realtime Database → Rules में इस प्रोजेक्ट की `firebase-database.rules.json` फाइल का JSON publish करें। Rules publish किए बिना Online Room पर `Permission denied` आएगा।
   - Online खेलने के लिए दोनों फोन में इंटरनेट चालू रखें। एक फोन **Online → Create Room** करे और दूसरे फोन में वही 6-character code डालकर **Join Room** करें।
   - Offline VS AI और Arcade इंटरनेट के बिना चलते रहेंगे।

2. **Google AdMob (विज्ञापन जोड़ने के लिए — वैकल्पिक)**:
   - `src/services/ads/admobService.ts` और `android/app/src/main/res/values/strings.xml` में `ca-app-pub-XXXXXXXXXXXXXXXX...` प्लेसहोल्डर IDs को अपनी असली AdMob App ID व Ad Unit ID से बदलें।
   - `android/app/src/main/AndroidManifest.xml` में AdMob `<meta-data>` ब्लॉक को uncomment करें।

3. **Release Signing (Play Store अपलोड के लिए)**:
   - Play Store पर डालने के लिए `android/app/build.gradle` में अपना Release Keystore जोड़ें।


## Online Multiplayer implementation notes
- `src/services/multiplayer/FirebaseMultiplayerAdapter.ts` handles anonymous sign-in, room creation/join, disconnect cleanup and Realtime Database subscriptions.
- `src/App.tsx` connects room controls to the game and exchanges fighter snapshots while a room is active.
- `src/game/three/MastiFightEngine.ts` disables the local AI opponent in online mode, applies the remote fighter snapshot and processes one-time incoming hit events.
- `firebase-database.rules.json` is the rules file to publish in Firebase Realtime Database.
- After editing React/TypeScript source, rebuild the web assets (`npm install`, `npm run build`) and copy the generated `dist/` contents into `android/app/src/main/assets/public/` before building the Android APK. The checked-in Android web bundle is not regenerated automatically by Gradle.
