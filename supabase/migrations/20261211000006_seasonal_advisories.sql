-- Evergreen seasonal advisories, credited to TERRAVA editors (not news).
-- Staff replace/extend these with live alerts from official sources.
insert into public.safety_alerts (severity, topic, area_bn, area_en, title_bn, title_en, body_bn, body_en, source, starts_at, expires_at)
values
  ('warn', 'weather', 'দক্ষিণবঙ্গের ফেরিঘাট', 'Southern ferry routes',
   'ঘন কুয়াশায় ভোরে ফেরি বন্ধ থাকতে পারে',
   'Ferries may stop at dawn in dense fog',
   'শীতে পাটুরিয়া–দৌলতদিয়া ও অন্যান্য রুটে ভোরে ফেরি চলাচল প্রায়ই বন্ধ থাকে। দক্ষিণবঙ্গে গেলে সকাল ৯টার পরে রওনা দিন।',
   'In winter, dawn ferries on Paturia–Daulatdia and other routes are often suspended. Heading south? Leave after 9 am.',
   'TERRAVA · মৌসুমি পরামর্শ', '2026-12-01', '2027-02-28'),
  ('alert', 'health', 'কক্সবাজার', 'Cox''s Bazar',
   'কক্সবাজারে ডেঙ্গুর ঝুঁকি এখনো বেশি',
   'Dengue risk is still high in Cox''s Bazar',
   'মশারোধী ক্রিম সাথে রাখুন',
   'Carry mosquito repellent',
   'TERRAVA · মৌসুমি পরামর্শ', '2026-12-01', '2027-01-31');
