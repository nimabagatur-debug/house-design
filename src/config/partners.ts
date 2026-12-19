// Building company partners. Add real partners here (or in the Supabase "partners" table — see supabase/schema.sql).
// Each partner can offer house templates: a sample key from src/lib/generate.ts SAMPLES, or a wizard setup.
import type { WizardInput } from '@/lib/generate';

export interface Partner {
  id: string;
  name: string;           // company name
  city?: string;
  about_mn?: string; about_en?: string;
  phone?: string; email?: string; facebook?: string; website?: string;
  color?: string;         // brand colour for the card
  demo?: boolean;         // true = example card, not a real company
  templates: { title_mn: string; title_en: string; sample?: string; wizard?: WizardInput; price_from?: number }[];
}

/** Where companies write to join (shown on the "Become a partner" card). Leave empty to hide the button. */
export const PARTNER_CONTACT_EMAIL = '';

export const PARTNERS: Partner[] = [
  {
    id: 'demo', name: 'Жишээ Барилга ХХК', city: 'Улаанбаатар', demo: true, color: '#2f6fed',
    about_mn: 'Хамтрагч компанийн карт ингэж харагдана. Бодит компани биш.', about_en: 'This is how a partner company card looks. Not a real company.',
    templates: [
      { title_mn: 'Хоёр давхар 9×7, сонгодог', title_en: 'Two-storey 9×7, classic', sample: 's97', price_from: 180000000 },
      { title_mn: 'Зуслангийн байшин, модон', title_en: 'Timber summer house', sample: 's68v', price_from: 60000000 },
    ],
  },
];
