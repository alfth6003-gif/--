حزمة دوري مجمع الفتح التعليمي — النشر السحابي عبر GitHub Actions
=================================================================

هذه الحزمة تضم ملفات الموقع، قاعدة البيانات، وظيفة الإدارة، وإعداد النشر التلقائي.

محتويات مهمة:
- index.html / style.css / script.js / hero-league.jpg: الموقع.
- supabase/setup.sql: إنشاء جدول الدوري وسياسات القراءة العامة وإعداد Realtime.
- supabase/functions/admin-save/index.ts: وظيفة التحقق من رمز الإدارة وحفظ التعديلات.
- supabase/config.toml: إعداد وظيفة admin-save بحيث تستخدم تحقق رمز الإدارة داخل الوظيفة.
- .github/workflows/deploy-supabase.yml: نشر الوظيفة تلقائيًا من GitHub.

خطوات الربط (مرة واحدة):
1. ارفع محتويات المجلد إلى جذر مستودع GitHub، بحيث يكون مجلد .github بجانب index.html ومجلد supabase.
2. في GitHub افتح المستودع ثم Settings > Secrets and variables > Actions > New repository secret.
   الاسم: SUPABASE_ACCESS_TOKEN
   القيمة: أنشئ Access Token من حساب Supabase (لا تستخدم sb_secret أو service_role).
3. شغّل ملف قاعدة البيانات supabase/setup.sql في Supabase SQL Editor مرة واحدة. هذا الملف يتجنب خطأ إضافة الجدول إلى Realtime إذا كان مضافًا مسبقًا.
4. تأكد أن Secret باسم ADMIN_ACCESS_CODE موجود في إعدادات Edge Function Secrets في Supabase، وقيمته رمز الإدارة الذي اخترته. لا تضعه في GitHub أو ملفات الموقع.
5. بعد رفع الملفات إلى الفرع main، افتح GitHub > Actions وتأكد من نجاح مهمة Deploy Supabase Edge Function. ويمكن تشغيلها يدويًا من Run workflow. أمر النشر يتضمن --yes للتأكيد الآلي.
6. فعّل GitHub Pages من Settings > Pages واجعل النشر من الفرع main والجذر (/(root)) إذا كانت ملفات الموقع في جذر المستودع.

مهم جدًا:
- لا ترفع أي ملف يحتوي على sb_secret أو service_role أو رمز الإدارة.
- لا تنشر SUPABASE_ACCESS_TOKEN في الكود أو المحادثات؛ أضفه كـ Repository Secret فقط.
- المفتاح العام الموجود في script.js مخصص للواجهة العامة، وليس مفتاحًا سريًا.
- لأن مفتاحًا سريًا سبق مشاركته في محادثة، ألغِه/دوّره من Supabase.
- لا تعتبر المزامنة جاهزة حتى تنجح مهمة GitHub Actions وتُختبر التعديلات من جهازين.
- إذا كان اسم الفرع الافتراضي في مستودعك غير main، غيّر اسم الفرع في workflow إلى اسم فرعك.

النشر التلقائي:
كل تغيير في مجلد supabase على الفرع main يشغّل نشر وظيفة admin-save.


تنبيه أمني: لا تستخدم رمز إدارة سبق إرساله في محادثة. اختر رمزًا جديدًا لا تستخدمه في أي حساب آخر، وأدخله بنفسك في Supabase ضمن Edge Function Secrets باسم ADMIN_ACCESS_CODE. لا تضع الرمز داخل الملفات أو GitHub.
