# 🎮 Neon Arena Survivors — Unity MVP (Android)

بازی کامل سبک **Vampire Survivors** ساخته‌شده با **Unity 6** — با خروجی **APK** که به‌صورت خودکار روی **GitHub Actions** ساخته می‌شود.

> این نسخهٔ Unity جایگزین نسخهٔ HTML است: همان بازی، اما موتور سه‌بعدی، نور، دوربین ارتوگرافیک، صدای سنتزشده و UI کامل uGUI.

---

## ✅ همین حالا قابل استفاده

| چی | لینک |
|---|---|
| 🎮 **بازی در مرورگر** | https://am4g.github.io/neon-arena-survivors-unity/ |
| 📱 **دانلود APK (۳.۶MB، اندروید ۷+)** | [NeonArenaSurvivors-web.apk](https://github.com/AM4G/neon-arena-survivors-unity/releases/download/web-apk-3/NeonArenaSurvivors-web.apk) |
| 🧩 **پروژه Unity** | همین ریپو (پوشهٔ `Assets/`) |

APK بالا با پایپ‌لاین GitHub Actions ساخته و تست شده (build سبز ✅). برای نصب، «نصب از منابع ناشناس» را فعال کن.

## ⚡ ساخت مجدد APK وب (بدون هیچ تنظیمی)

1. برو به تب **Actions** همین ریپو.
2. ورک‌فلوی **«Build Android APK (Web fallback)»** را انتخاب کن → **Run workflow**.
3. بعد از ~۵ دقیقه، از بخش **Artifacts** فایل `NeonArenaSurvivors-Web-APK` را دانلود کن.

این مسیر به **هیچ لایسنس Unity** نیاز ندارد و همان بازی را به‌صورت APK می‌دهد (نسخهٔ HTML داخل پوستهٔ Capacitor).

## 🏆 راه اصلی: APK نیتیو Unity

1. تب **Actions** → ورک‌فلوی **«Build Android APK (Unity)»** → **Run workflow**.
2. برای این یکی، **یک‌بار** باید لایسنس Unity را به‌عنوان Secret اضافه کنی (پایین توضیح داده شده).

### افزودن لایسنس Unity (یک‌بار برای همیشه)

Settings → Secrets and variables → Actions → **New repository secret**:

| Secret | مقدار |
|---|---|
| `UNITY_EMAIL` | ایمیل حساب Unity |
| `UNITY_PASSWORD` | پسورد حساب Unity |
| `UNITY_LICENSE` | محتوای Base64 فایل `Unity_lic.ulf` |

**گرفتن فایل `Unity_lic.ulf`:**
- یک بار Unity Hub را نصب کن و با لایسنس **Personal (رایگان)** وارد شو و یک پروژه باز کن.
- مسیر فایل:
  - Windows: `C:\ProgramData\Unity\Unity_lic.ulf`
  - macOS: `/Library/Application Support/Unity/Unity_lic.ulf`
  - Linux: `~/.local/share/unity3d/Unity/Unity_lic.ulf`
- تبدیل به Base64:
  - Linux: `base64 -w0 Unity_lic.ulf`
  - macOS: `base64 -i Unity_lic.ulf`
  - Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\ProgramData\Unity\Unity_lic.ulf"))`
- خروجی را در Secret با نام `UNITY_LICENSE` بگذار.

بعد از آن، هر بار که ورک‌فلو را اجرا کنی APK ساخته می‌شود و هم روی **Artifacts** و هم روی **Releases** قابل دانلود است.

نسخهٔ Unity پین‌شده: **6000.0.85f1** (Unity 6 LTS) — همان نسخه‌ای که ایمیج رسمی game-ci برایش موجود است. اگر می‌خواهی نسخهٔ دیگری بیلد کنی، در `.github/workflows/build-android-apk.yml` مقدار `unityVersion` را عوض کن.

## 🧱 اجرای پروژه به‌صورت محلی

1. **Unity Hub** → نصب **Unity 6000.0.85f1** + ماژول **Android Build Support** (همراه SDK/NDK/JDK).
2. پروژه را با `Add project from disk` باز کن (ریشهٔ همین ریپو).
3. منوی **Neon Arena → Create Main Scene** را بزن (صحنه از کد ساخته می‌شود؛ فایل صحنه در ریپو نیست).
4. منوی **Neon Arena → Configure Player Settings (Android)**.
5. **File → Build Settings → Android → Build**.

یا مستقیم با CLI:
```bash
Unity -batchmode -quit -projectPath . -executeMethod SceneSetup.CreateScene
Unity -batchmode -quit -projectPath . -executeMethod SceneSetup.ConfigurePlayer
Unity -batchmode -quit -projectPath . -executeMethod CIBuild.PerformBuild
```

## 🎯 چه چیزی داخل بازی هست؟

- **۳ هیرو:** Nova (متعادل) / Blaze (سریع، ۲۰٪ دمیج بیشتر) / Titan (تانک، ۱۵۰ جان + زره)
- **۴ سلاح خودکار:** Magic Bolt (شلیک)، Orbit Blades (چاقو دور خود)، Nova Pulse (موج انفجاری)، Chain Lightning (صاعقهٔ زنجیره‌ای)
- **۱۵ آپگرید درون‌ران** با سیستم کارت سه‌گزینه‌ای
- **۵ دشمن + باس هر ۹۰ ثانیه** با صندوق جایزه (Chest)
- **موج‌ها (Wave)** هر ۳۰ ثانیه با افزایش سختی، اسپاونر با منحنی رشد
- **حرکت + داش (Dash) با i-frames**، جوی‌استیک لمسی، کنترل کیبورد
- **سیستم سکه و فروشگاه دائمی** (Vitality / Swift / Power / Magnet) با ذخیره‌سازی `PlayerPrefs`
- **Revive یک‌باره** در هر ران + منوی Pause + صفحهٔ Game Over با آمار
- **صدا:** همهٔ افکت‌ها به‌صورت پروسیجرال در زمان اجرا ساخته می‌شوند (هیچ فایل صوتی لازم نیست)
- **دوربین:** ارتوگرافیک با follow و screen shake، نور و متریال نئونی (Emission)

## 📁 ساختار پروژه

```
Assets/
  Scripts/
    GameBootstrap.cs     ← نقطهٔ ورود: کل دنیا + UI را در زمان اجرا می‌سازد
    GameManager.cs       ← استیت بازی، آمار ران، سکه
    PlayerController.cs  ← حرکت، داش، جان، XP، لول
    WeaponSystem.cs      ← چهار سلاح
    Enemy.cs             ← دشمن‌ها و دراپ‌ها
    EnemySpawner.cs      ← اسپاون، موج، باس
    UpgradeSystem.cs     ← کارت‌های آپگرید
    Pickup.cs            ← جم XP، دراپ جان، صندوق
    Projectile.cs        ← شلیک‌ها
    UIManager.cs         ← تمام UI با uGUI
    VirtualJoystick.cs   ← جوی‌استیک لمسی
    AudioManager.cs      ← SFX پروسیجرال
    CameraFollow.cs / DamageNumber.cs / SaveSystem.cs
  Editor/
    SceneSetup.cs        ← ساخت صحنه + تنظیمات اندروید از منو
    CIBuild.cs           ← بیلد اندروید برای GitHub Actions
.github/workflows/
  build-android-apk.yml  ← بیلد Unity → APK (نیاز به لایسنس)
  build-web-apk.yml      ← بیلد Capacitor → APK (بدون لایسنس)
fallback-web-apk/        ← نسخهٔ HTML همان بازی + پروژهٔ Capacitor
```

نکتهٔ فنی: بازی **هیچ asset باینری** (مدل، تکسچر، صدا، پریفب) ندارد؛ همه‌چیز از کد ساخته می‌شود. به همین دلیل پروژه روی یک نصب تمیز Unity بدون هیچ مراحل ایمپورت، کامپایل و بیلد می‌شود.

## 💰 درآمدزایی (قدم بعدی)

- **AdMob Rewarded** روی دکمهٔ Revive (هوک آماده است: `UIManager.DoRevive()`)
- **IAP:** حذف تبلیغ + بستهٔ سکه (Google Play Billing)
- **انتشار:** برای Google Play باید به‌جای APK خروجی **AAB** بدهی و امضا کنی:
  - Keystore بساز و در Secrets بگذار (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASS`, ...)
  - در `CIBuild` مقدار `EditorUserBuildSettings.buildAppBundle = true` را فعال کن.

## 📜 لایسنس
MIT — استفادهٔ تجاری آزاد است.
