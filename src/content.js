export const copy = {
  experience: 'THE IMPACT CODE',
  title: 'صُنّاع الأثر | نوفمبر 2026',
  opening: 'لكل إنجاز بصمة، ولكل أثر صانع.',
  openingEn: 'Every impact has a signature.',
  hashtag: '#BuildWithPAIC',
  finalAr: 'تسع بصمات، أثر واحد.',
  finalEn: 'Individual brilliance. Collective impact.',
  thanks: 'شكرًا لصُنّاع الأثر',
  start: 'ابدأ التجربة',
  silent: 'بدون صوت',
  silentLabel: 'ابدأ التجربة بدون صوت',
  hint: 'اختر بصمة لاكتشاف صانع الأثر.',
  continue: 'متابعة الاكتشاف',
  replay: 'إعادة التجربة',
  replayConfirm: 'تأكيد الإعادة',
  review: 'استعراض صُنّاع الأثر',
  collective: 'شاهد الأثر الجماعي',
  error: 'تعذّر التحقق من هذه البصمة',
  contextLost: 'انقطع عرض المشهد. يمكن المتابعة بطريقة بديلة مع الاحتفاظ بالاكتشاف.',
  contextAction: 'المتابعة',
  fatal: 'تعذّر تشغيل التجربة.',
  cryptoMissing: 'يتطلب فك البصمات فتح الصفحة عبر خادم محلي أو اتصال آمن.',
  boot: [
    'INITIALIZING IMPACT PROTOCOL',
    'ENCRYPTED SIGNATURES DETECTED',
    '09 IDENTITIES LOCATED',
    'SYSTEM READY',
  ],
  states: {
    detected: 'ENCRYPTED SIGNATURE DETECTED',
    progress: 'DECRYPTION IN PROGRESS',
    verified: 'SIGNATURE VERIFIED',
    decoded: 'IDENTITY DECODED',
    mismatch: 'SIGNATURE MISMATCH',
  },
};

export function progressLine(count) {
  return `تم اكتشاف ${count} من 9 بصمات`;
}

export function countLabel(count) {
  return String(count).padStart(2, '0');
}
