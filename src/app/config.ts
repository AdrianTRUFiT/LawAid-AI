// Public, build-time configuration (Vite `VITE_*` env vars). Nothing secret belongs here.

const env = (import.meta as any).env ?? {};

export const LINKS = {
  /** Mind Warriors Tribe join page. Hidden ("opens soon") until set. */
  tribe: (env.VITE_TRIBE_URL as string) || '',
  /** TRUFiT Mind Mastery sales/enrollment page. Hidden until set (checkout is not yet live). */
  mindMastery: (env.VITE_MIND_MASTERY_URL as string) || '',
  /** Public introduction video linked from the founder's TRUFiT | Performance Wellness page. */
  mindMasteryVideo: (env.VITE_MIND_MASTERY_VIDEO_URL as string) || 'https://vimeo.com/trifittv/trufit-mind-mastery',
  founderMessage: 'https://vimeo.com/trifittv/message-from-adrian-trufit',
};

/** Customer support contact shown on purchase, restore and privacy screens. */
export const SUPPORT_EMAIL = (env.VITE_SUPPORT_EMAIL as string) || '';

export const PRICE_LABEL = '$49';

/** Cross-product Mind Mastery checkout inside LawAid AI. Off until qualified (VITE_MIND_MASTERY_ENROLL=on). */
export const MIND_MASTERY_ENROLL = (env.VITE_MIND_MASTERY_ENROLL as string) === 'on';

/** Where Mind Mastery members open their program after enrolling (not yet connected → shown as pending). */
export const MIND_MASTERY_ACCESS_URL = (env.VITE_MIND_MASTERY_ACCESS_URL as string) || '';
