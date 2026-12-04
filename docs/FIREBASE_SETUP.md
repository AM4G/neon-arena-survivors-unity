# اتصال کامل به Firebase — راهنمای گام‌به‌گام

این پروژه **کل لایهٔ Firebase** را دارد (Auth، Firestore، آنالیتیکس، کانفیگ زنده، لیدربورد جهانی).
فقط یک چیز از تو لازم است: **پروژهٔ Firebase خودت**. چون ساخت پروژه با حساب گوگل خودت انجام می‌شود، من نمی‌توانم از طرف تو بسازم — اما همهٔ کدها آماده‌اند و فقط باید ۴ مقدار را جای‌گذاری کنی.

بدون Firebase هم بازی کامل کار می‌کند (حالت OFFLINE). هیچ‌وقت کرش نمی‌کند.

---

## ۱) ساختن پروژه (۳ دقیقه)

1. برو به <https://console.firebase.google.com> → **Add project** → اسم: `neon-arena` → Google Analytics را **فعال** کن.
2. داخل پروژه: آیکون **</>** (Web) → اسم اپ: `Neon Arena Web` → **Register app**.
3. یک آبجکت config به تو می‌دهد شبیه این:

```js
const firebaseConfig = {
  apiKey: "AIzaSy....",
  authDomain: "neon-arena.firebaseapp.com",
  projectId: "neon-arena",
  storageBucket: "neon-arena.appspot.com",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef123456"
};
```

4. این آبجکت را در فایل **`src/firebase-config.js`** جای `null` بگذار:

```js
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSy....",
  // ... بقیهٔ مقادیر
};
```

5. ریبیلد و پوش:

```bash
python3 build.py          # docs/index.html دوباره ساخته می‌شود
git add -A && git commit -m "firebase config" && git push
```

> **نکتهٔ امنیتی:** این کلیدها **راز نیستند** و برای اپ وب عمومی‌اند (خود گوگل هم می‌گوید).
> امنیت داده‌ها با **Firestore Rules** تأمین می‌شود، نه با مخفی کردن apiKey.

---

## ۲) فعال‌سازی سرویس‌ها

### الف) Authentication
- **Build → Authentication → Get started**
- تب **Sign-in method** → **Anonymous** را فعال کن → Save.
- (اختیاری برای بعد) Google / Apple را هم می‌توانی اضافه کنی.

### ب) Firestore
- **Build → Firestore Database → Create database**
- حالت **Production mode** را انتخاب کن (نه test).
- Location: نزدیک‌ترین منطقه (مثلاً `europe-west3` برای آلمان).
- تب **Rules** → محتوای فایل [`firestore.rules`](firestore.rules) این ریپو را کپی/پیست کن → **Publish**.

### ج) Analytics
- موقع ساخت پروژه فعال شده. اگر نه: **Project settings → Integrations → Google Analytics → Enable**.

### د) کانفیگ زندهٔ بالانس (اختیاری ولی خیلی کاربردی)
در Firestore یک کالکشن به نام `config` بساز و سند `balance` را با این فیلدها:

| فیلد | معنی | بازهٔ مجاز |
|---|---|---|
| `spawnMul` | ضریب نرخ اسپاون دشمن | 0.5 – 2 |
| `dmgMul` | ضریب دمیج دشمن | 0.4 – 2 |
| `hpMul` | ضریب جان دشمن | 0.4 – 3 |
| `xpMul` | ضریب XP | 0.5 – 3 |
| `rewardMul` | ضریب پاداش | 0.5 – 3 |

مثال: اگر هفتهٔ اول دیدی بازی سخت است، `dmgMul: 0.8` بگذار و **بدون انتشار آپدیت** همهٔ بازیکن‌ها آسان‌تر بازی می‌کنند.
مقادیر در کد **کلمپ** می‌شوند، پس یک عدد اشتباه نمی‌تواند بازی را خراب کند.

---

## ۳) مدل داده

```
players/{uid}                            ← ذخیرهٔ ابری بازیکن
  coins, gems, stars{}, bestScore{}, unlockedStage,
  metaUpgrades{}, heroLevels{}, heroXp{}, ownedHeroes[],
  ownedSkins[], selectedHero, selectedSkin, achievements[],
  totalKills, totalBosses, totalCoins, runs, bestLevel,
  daily{streak,last}, updatedAt, appVersion

leaderboard/stage{id}/scores/{uid}        ← لیدربورد هر مرحله
  name, score, stage, level, kills, updatedAt

config/balance                            ← بالانس زنده (فقط کنسول)
```

## ۴) ایندکس لازم برای لیدربورد

لیدربورد از `orderBy('score','desc').limit(20)` استفاده می‌کند که **ایندکس تک‌فیلدی** می‌خواهد و Firestore خودش پیشنهاد ساختش را می‌دهد.
اگر خواستی دستی بسازی: **Firestore → Indexes → Composite** → Collection `scores` (Collection group: `scores`) → فیلد `score` نزولی.

اگر پیام `The query requires an index` دیدی، روی لینک داخل خطا بزن؛ خودش ایندکس را می‌سازد.

---

## ۵) چه چیزهایی الان در بازی وصل است

| قابلیت | کجا | رفتار |
|---|---|---|
| ورود ناشناس (Anonymous Auth) | `FB.init()` در `src/firebase.js` | هر دستگاه یک uid پایدار |
| ذخیرهٔ ابری | `FB.pushSave()` / `pullSave()` | بعد از هر ران، خرید، جایزه |
| بازیابی خودکار | `UI.initCloud()` | اگر پروفایل محلی خالی باشد و ابری جدیدتر، خودکار دانلود می‌شود |
| تضاد نسخه‌ها | `UI.cloudDownload()` | پیام «CLOUD SAVE AVAILABLE» در OPTIONS |
| لیدربورد جهانی | `FB.topScores()` / `submitScore()` | صفحهٔ RANKS به‌جای رقیب‌های ساختگی |
| آنالیتیکس | `FB.log()` | `session_start`, `run_start`, `level_up`, `boss_kill`, `stage_clear`, `run_end`, `iap_purchase`, `daily_claim`, `quest_claim`, `hero_unlock` |
| بالانس زنده | `Balance.apply()` | `config/balance` بدون آپدیت اپ |

### رخدادهای آنالیتیکس که برای تصمیم‌گیری لازم داری
- **قیف:** `run_start` → `stage_clear` (نرخ برد هر مرحله)
- **سختی:** توزیع `stars` در `stage_clear` (اگر همه ۱ ستاره می‌گیرند، سختی بالاست)
- **اقتصاد:** `iap_purchase` با `sku` و `value`، و `daily_claim` برای نگه‌داشت
- **بازگشت:** `session_start` روزانه برای DAU

در کنسول: **Analytics → Events** و **Analytics → Dashboards**.

---

## ۶) دیپلوی روی Firebase Hosting (اختیاری)

اگر به‌جای GitHub Pages خواستی Firebase Hosting:

```bash
npm i -g firebase-tools
firebase login
firebase init hosting      # public dir = docs , single-page = Yes
firebase deploy
```

فایل `firebase.json` آماده در ریشهٔ ریپو هست. ورک‌فلوی `firebase-deploy.yml` هم می‌تواند خودکار دیپلوی کند
(به Secret با نام `FIREBASE_SERVICE_ACCOUNT` نیاز دارد — از **Project settings → Service accounts → Generate new private key**).

---

## ۷) اپ اندروید (APK)

نسخهٔ فعلی از **SDK وب فایربیس داخل WebView** استفاده می‌کند؛ یعنی Auth / Firestore / Analytics همه در APK هم کار می‌کنند و **به هیچ فایل نیتیو نیاز نیست**.

اگر بعداً خواستی قابلیت‌های نیتیو را هم داشته باشی (Push Notification، Crashlytics، Performance):

```bash
cd fallback-web-apk
npm i @capacitor-firebase/analytics @capacitor-firebase/crashlytics @capacitor-firebase/messaging
npx cap sync android
```

و فایل `google-services.json` را از کنسول (**Project settings → Your apps → Android app**) بگیر و بگذار در:
`fallback-web-apk/android/app/google-services.json`

سپس در GitHub: **Settings → Secrets → Actions →** `GOOGLE_SERVICES_JSON` = محتوای Base64 همان فایل.
ورک‌فلوی بیلد، اگر این Secret وجود داشته باشد، خودش فایل را در پروژهٔ اندروید می‌گذارد.

---

## عیب‌یابی سریع

| علامت | علت | راه‌حل |
|---|---|---|
| چیپ بالای منو: **OFFLINE** | `window.FIREBASE_CONFIG` خالی است | مرحلهٔ ۱ را انجام بده و `build.py` را اجرا کن |
| **CLOUD ERROR** | قواعد Firestore یا Auth غیرفعال | Rules را منتشر کن، Anonymous را فعال کن |
| لیدربورد خالی | هنوز کسی امتیاز نفرستاده / ایندکس نیست | یک ران بکن؛ لینک ساخت ایندکس در Console را بزن |
| خطای `permission-denied` | uid با مسیر نمی‌خواند | مطمئن شو Rules دقیقاً همان فایل ریپو است |
| در مرورگر کار می‌کند، در APK نه | اینترنت/WebView | در APK، `androidScheme: https` در `capacitor.config.json` لازم است (ست شده) |

---

## چرا Anonymous Auth؟

- بازیکن بدون ثبت‌نام و رمز، همان لحظه آنلاین می‌شود (نرخ تبدیل بالاتر).
- uid پایدار می‌ماند تا وقتی اپ را پاک نکند.
- بعداً می‌توانی با `linkWithCredential` همان uid را به Google/Apple/ایمیل ارتقا بدهی تا بین دستگاه‌ها سینک شود — کد از قبل برای آن آماده است (فقط یک دکمه لازم دارد).
