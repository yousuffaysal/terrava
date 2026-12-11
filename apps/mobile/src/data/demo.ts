/**
 * Demo content from `TERRAVA App v3.dc.html`. Everything here is placeholder
 * data (Handoff §6) and will be replaced by Supabase queries behind
 * src/services once the backend exists. Strings are Bangla source text;
 * screens pass them through t().
 */
import type { Status } from '@/components/ui';

export const demoUser = {
  name: 'রাফি',
  fullName: 'রাফি আহমেদ',
  location: 'মিরপুর, ঢাকা',
  avatar: 'av-1' as const,
};

export const categories = [
  { key: 'hills', label: 'পাহাড়', tint: '#EAF5C3', icon: 'Mountain' },
  { key: 'sea', label: 'সমুদ্র', tint: '#DCEEFA', icon: 'Waves' },
  { key: 'nature', label: 'প্রকৃতি', tint: '#DDF2E3', icon: 'Leaf' },
  { key: 'history', label: 'ইতিহাস', tint: '#F6E8D2', icon: 'Landmark' },
  { key: 'tea', label: 'চা-বাগান', tint: '#EAF5C3', icon: 'Coffee' },
  { key: 'islands', label: 'দ্বীপ', tint: '#DCEEFA', icon: 'TreePalm' },
] as const;

export const forYou = [
  {
    id: 'nilgiri',
    name: 'নীলগিরি',
    meta: 'বান্দরবান · ঢাকা থেকে ৮ ঘণ্টা',
    reason: 'মেঘের উপর সূর্যোদয়',
    image: require('../../assets/slots/home-rec-1.webp'),
  },
  {
    id: 'sajek',
    name: 'সাজেক ভ্যালি',
    meta: 'রাঙামাটি · ঢাকা থেকে ৯ ঘণ্টা',
    reason: 'ডিসেম্বরে আকাশ পরিষ্কার',
    image: require('../../assets/hero/sajek.webp'),
  },
  {
    id: 'lawachara',
    name: 'লাউয়াছড়া',
    meta: 'মৌলভীবাজার · ঢাকা থেকে ৪ ঘণ্টা',
    reason: 'উল্লুক দেখার সেরা সময়',
    image: require('../../assets/slots/home-rec-3.webp'),
  },
];

export const safetyUpdates: {
  title: string;
  body: string;
  source: string;
  status: Status;
}[] = [
  {
    title: 'ঘন কুয়াশায় ভোরে ফেরি বন্ধ থাকতে পারে',
    body: 'পাটুরিয়া–দৌলতদিয়া রুটে ভোর ৪টা থেকে ৮টা। দক্ষিণবঙ্গে গেলে সকাল ৯টার পরে রওনা দিন।',
    source: 'আবহাওয়া অধিদপ্তর · ৪০ মিনিট আগে',
    status: 'warn',
  },
  {
    title: 'কক্সবাজারে ডেঙ্গুর ঝুঁকি এখনো বেশি',
    body: 'মশারোধী ক্রিম সাথে রাখুন',
    source: 'স্বাস্থ্য অধিদপ্তর · ৩ ঘণ্টা আগে',
    status: 'alert',
  },
];

export const nextTrip = {
  name: 'সাজেক ভ্যালি',
  meta: '১২–১৪ ডিসেম্বর · ৪ জন',
  daysLeft: 17,
  packed: 8,
  packTotal: 14,
};

/** S09: the six risk topics for the active destination. */
export const riskTopics: {
  key: string;
  title: string;
  value: string;
  status: Status;
  icon: 'Sun' | 'Construction' | 'TriangleAlert' | 'Waves' | 'Droplet' | 'Ban';
}[] = [
  { key: 'weather', title: '৭২ ঘণ্টার আবহাওয়া', value: 'পরিষ্কার, রাতে ১৩°', status: 'ok', icon: 'Sun' },
  { key: 'roads', title: 'রাস্তা ও অবরোধ', value: 'এসকর্ট চালু', status: 'ok', icon: 'Construction' },
  { key: 'conflict', title: 'সংঘর্ষ', value: 'কোনো রিপোর্ট নেই', status: 'info', icon: 'TriangleAlert' },
  { key: 'flood', title: 'বন্যা ও ভূমিধস', value: 'ঝুঁকি নেই', status: 'ok', icon: 'Waves' },
  { key: 'health', title: 'স্বাস্থ্যঝুঁকি', value: 'ম্যালেরিয়া, মাঝারি', status: 'warn', icon: 'Droplet' },
  { key: 'gov', title: 'সরকারি নিষেধাজ্ঞা', value: 'বর্তমানে নেই', status: 'ok', icon: 'Ban' },
];

/** S10: trusted contacts who receive the live location. */
export const sosContacts = [
  { name: 'মা', avatar: 'av-2' as const },
  { name: 'ভাইয়া', avatar: 'av-3' as const },
  { name: 'তানিয়া', avatar: 'av-t' as const },
];

export const sosLocation = 'রুইলুই পাড়া, সাজেক · ২৩.৩৮° উ, ৯২.২৯° পূ';
