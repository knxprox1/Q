# توثيق وخارطة طريق مشروع «ليالي الورد» (`layali-alward`)

> **آخر تحديث:** ١٩ نوفمبر ٢٠٢٦  
> **الحالة الحالية:** التطبيق مكتمل وجاهز للإطلاق التجريبي على الويب/PWA (٢٠ عالماً، ٦٠ مستوى، ١٨٠ سؤالاً تفاعلياً + ٣ أنماط تفاعلية + غرفة دردشة هجينة + مزامنة سحابية مشفّرة E2EE + نسخ احتياطي محلي مشفّر + دعم التثبيت والعمل دون اتصال عبر PWA)، مع نشر قواعد `firestore.rules` على قاعدة بيانات Firestore، وبقاء خطوات النشر الخارجي الإضافية (توثيق النطاق في Firebase Auth وتجميع Android Studio) في بيئة المالك.

---

## ١. التوجه العام وفلسفة المشروع

«ليالي الورد» تطبيق زوجي (+١٨، Mobile-First، RTL Arabic) مصمم ليعمل **محلياً أولاً (Offline-First) على الويب كـ PWA وعلى أندرويد عبر Capacitor** مع إتاحة **مزامنة ثنائية مرنة** تجمع بين:

1. **إعداد النسخة الأولي (`roleConfigured`) وإمكانية التبديل الآمن:**  
   عند تشغيل التطبيق لأول مرة، يختار المستخدم نسخته (`نسخة الزوجة` أو `نسخة الزوج`) ويدخل اسمه، مع شاشة للخصوصية وشروط الاستخدام (`PrivacyPolicyModal`). كما يمكن التبديل لاحقاً بين النسختين من الإعدادات عبر `switchDeviceRole` مع تأكيد صريح وإدارة الخزنة المرتبطة بأمان.
2. **تجربة ثنائية الأجهزة (`نسخة الزوجة` و`نسخة الزوج`):**
   - **نسخة الزوجة (`role: 'wife'`):** تخوض نمط الأسئلة الرئيسي (٢٠ عالماً / ٦٠ مستوى / ١٨٠ سؤالاً)، تختار وتعتمد إجاباتها، وتقرأ «القصاصة الفنية التفسيرية» مع التوقيت المتدرج لظهور البطاقات والختم الملكي، كما يمكنها مراجعة المستويات المكتملة أو إعادتها.
   - **نسخة الزوج (`role: 'husband'`):** يفتح التطبيق بضمائر وصياغة مخصّصة له في كافة الشاشات، ويستعرض اختيارات الزوجة المتزامنة للقراءة فقط مع إتاحة التفاعلات المشتركة على الأسئلة والأنماط التفاعلية الثلاثة وغرفة الدردشة.
3. **الأنماط التفاعلية الأربعة (`src/data/gameData.ts` و `src/data/interactiveModes.ts`):**
   - **نمط الأسئلة والمستويات (`mode-questions`):** ٢٠ عالماً موضوعياً، ٦٠ مستوى، ١٨٠ سؤالاً مع نظام الاستمرار والذكريات وسجل الشريك (`PartnerLogScreen`).
   - **بطاقات الجرأة (`mode-cards`):** سحب تفاعلي من مجموعات بطاقات متدرجة مع حفظ المفضلة وتزامن الجلسات.
   - **همسات الحوار (`mode-dialogue`):** مواضيع حوار عميقة واقتراح يومي متجدد وتوثيق النقاشات.
   - **تحديات المساء (`mode-challenges`):** تحديات زوجية عملية قابلة للختم والمزامنة الثنائية.
4. **العمل بدون إنترنت (PWA + Capacitor) والاقتران القريب لأندرويد:**
   - **دعم PWA كامل (`vite-plugin-pwa`):** Service Worker (`registerType: 'autoUpdate'`) مع تخزين مؤقت مسبق لكل حزم JS/CSS والخطوط المحلية (`@fontsource/tajawal` و`@fontsource/baloo-bhaijaan-2` و`@fontsource/cormorant-garamond`) والأيقونات، وواجهة تثبيت مدمجة في الإعدادات (`usePWAInstall`).
   - **الإضافة الأصلية `LayaliNearby` للأندرويد فقط (`native/android/LayaliNearbyPlugin.kt`):** تعتمد على **Google Nearby Connections API** (`Strategy.P2P_POINT_TO_POINT`) مع تقسيم الحزم (`<= 16KB`) والتحقق الصريح برمز اقتران رباعي وتثبيت هوية الشريك وحماية الشاشة (`FLAG_SECURE`).
5. **المزامنة السحابية التلقائية المشفّرة عند توفر الإنترنت (Firebase Auth + Firestore E2EE):**
   - **التحميل الكسول (`src/sync/cloudClientLoader.ts`):** لا تُحمّل حزمة Firebase (~180KB) في مسار الإقلاع الأولي للتطبيق المحلي ما لم توجد جلسة سحابية نشطة أو رابط دعوة أو طلب مزامنة.
   - **تشفير صفري المعرفة (`src/utils/cloudCrypto.ts`):** تشفير **AES-256-GCM** محلي للإجابات والمشاعر والرسائل قبل مغادرة الجهاز، وروابط دعوة مجزأة (`#joinVault=`) تُمسح فوراً من شريط العنوان مع التحقق عبر `joinTokenHash` و`joinProofHash`.
6. **النسخ الاحتياطي المحلي المشفّر (`src/utils/localBackup.ts`):**
   - إمكانية تصدير ملف `.layali.json` مشفّر بكلمة مرور شخصية (PBKDF2 120,000 دورة SHA-256 + AES-256-GCM مع AAD) واستيراده في أي متصفح أو جهاز دون الاعتماد على الخوادم السحابية.

---

## ٢. البنية المعمارية المحدثة (`src/`)

### أ. البيانات والمحرك (`src/data/` و `src/game/`)
- **`src/data/types.ts`:** تعريف الأدوار (`'wife' | 'husband'`)، وحزم الدردشة (`ChatMessage`)، وتقدّم الأنماط التفاعلية، وإعدادات اللعبة.
- **`src/game/engine.ts`:** المحرك النقي لإدارة التقدّم، حساب الجاهزية والإكمال (`getPlatformProgress`، `getRealmProgress`، `getSetProgress`)، تبديل الأدوار، التفاعلات المشتركة، وتنقية البيانات المخزنة (`parseStoredProgress`، `sanitizeProgress`).
- **`src/game/reflection.ts`:** توليد القصاصة الفنية التفسيرية (`buildAnswerQissasa`) وفق الدور النشط.

### ب. الأمان والمزامنة والنسخ الاحتياطي (`src/utils/` و `src/sync/`)
- **`src/utils/security.ts` & `src/components/PrivacyLockOverlay.tsx`:** قفل رمز PIN، وستارة الخصوصية عند الخلفية، وتغليف `localStorage` بصيغة `LWV1:v3:`.
- **`src/utils/localBackup.ts`:** التصدير والاستيراد المشفّر لملفات النسخ الاحتياطي `.layali.json`.
- **`src/utils/chatStorage.ts` & `src/utils/indexedDbArchive.ts`:** تخزين الدردشة الهجينة مع منع التكرار وأرشفة الرسائل القديمة في IndexedDB.
- **`src/utils/cloudCrypto.ts`, `src/sync/cloudSync.ts`, `src/sync/cloudClientLoader.ts`:** التشفير السحابي والتحميل الكسول والتزامن عبر Firestore (`/vaults/{vaultId}`, `/messages/{messageId}`, `/sharedState/{stateId}`).
- **`src/sync/protocol.ts`, `src/sync/liveBus.ts`, `src/sync/capacitorBridge.ts`:** بروتوكول النقل المحلي لأندرويد وحزم `HELLO` و`SYNC_ANSWERS` و`LIVE_EVENT`.

### ج. الواجهات والخطافات (`src/components/` و `src/hooks/`)
- **`src/App.tsx`:** يجمع شاشات التطبيق مع تحميل كسول للشاشات الفرعية ونوافذ الخصوصية والنسخ الاحتياطي والمزامنة.
- **`src/components/PrivacyPolicyModal.tsx`:** نافذة الخصوصية وتنويه الفئة العمرية (+١٨) وتحذير حفظ نسخة احتياطية قبل مسح البيانات.
- **`src/components/profile/ProfileSettingsModal.tsx` & `src/hooks/usePWAInstall.ts`:** إدارة التثبيت كتطبيق (PWA/iOS)، التصدير والاستيراد المشفّر، تبديل النسخة، وقفل الخصوصية.

---

## ٣. متطلبات النشر الخارجي (خطوات المالك)

1. **نشر قواعد Firestore من حساب المالك:**
   ```bash
   firebase deploy --only firestore:rules
   ```
   *(يتحقق من حماية `/users/{userId}` و`/vaults/{vaultId}` و`/messages/{messageId}` و`/sharedState/{stateId}` والتحقق من البريد `isVerifiedEmail()`).*
2. **قائمة النطاقات المسموحة في Firebase Auth (Authorized Domains):**
   إضافة النطاق الفعلي للتطبيق (`ais-pre-65ocwmh5geft7ojrh3du66-59203040437.europe-west2.run.app` أو نطاق الإنتاج المخصص) في Firebase Console → Authentication → Settings → Authorized domains، وضبط `VITE_PUBLIC_APP_URL` في `.env` عند التغيير.
3. **تجميع نسخة أندرويد (Android Studio):**
   ```bash
   npm run build
   npm run check:android
   npx cap add android
   npx cap sync android
   ```
   ثم نسخ `native/android/LayaliNearbyPlugin.kt` وتسجيله في `MainActivity` وتفعيل أذونات البلوتوث والواي فاي القريب في `AndroidManifest.xml` والاختبار على هاتفين فعليين.
