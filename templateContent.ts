/**
 * templateAwareFieldsV1 — one content pack per business template.
 *
 * Single source of truth for the EXAMPLE text (placeholders), suggestion
 * options and hints shown inside lead forms, so a form matches the client's
 * template (a Clinic never shows a Real Estate "2 BHK" example, etc.).
 *
 * RULES:
 * - Use GENERAL category terms only — never a specialty/niche term
 *   (clinic = "Appointment / Consultation / Treatment", NOT "Cataract"/"Dental").
 * - This only changes example/suggestion text, never what a field saves.
 * - Unknown/missing template falls back to `general` — never another
 *   industry's example.
 */

export type TemplatePack = {
  /** Faint example in the free "Note / details" field. */
  notePh: string;
  /** Faint example in a "Service / Interest" field. */
  interestPh: string;
  /** Suggestion options for a "Service / Interest" picker. */
  interestOptions: string[];
  /** Faint example for "What they bought / took" (on convert). */
  itemPh: string;
  /** Faint example for a competitors field (agency D2C form). */
  competitorsPh: string;
};

const PACKS: Record<string, TemplatePack> = {
  general: {
    notePh: 'e.g. what the customer wants',
    interestPh: 'e.g. what the customer wants',
    interestOptions: ['Enquiry', 'Price / Quote', 'Service', 'Support'],
    itemPh: 'e.g. Service / Repeat order',
    competitorsPh: 'e.g. two businesses you compete with',
  },
  clinic: {
    notePh: 'e.g. problem, preferred time',
    interestPh: 'e.g. Appointment, Consultation, Treatment enquiry',
    interestOptions: ['Appointment', 'Consultation', 'Treatment enquiry', 'Follow-up', 'Report / Test'],
    itemPh: 'e.g. Consultation / Treatment',
    competitorsPh: 'e.g. two nearby clinics',
  },
  realestate: {
    notePh: 'e.g. budget, location, possession time',
    interestPh: 'e.g. Property type, Buy or Rent, Budget, Location',
    interestOptions: ['Buy', 'Rent', 'Plot', 'Flat / Apartment', 'Commercial', 'Site visit'],
    itemPh: 'e.g. Property booking',
    competitorsPh: 'e.g. two other builders / agents',
  },
  coaching: {
    notePh: 'e.g. course, batch, fees',
    interestPh: 'e.g. Course/Class, Subject, Batch timing',
    interestOptions: ['Course / Class', 'Demo class', 'Subject', 'Batch timing', 'Fees enquiry'],
    itemPh: 'e.g. Course / Admission',
    competitorsPh: 'e.g. two other institutes',
  },
  restaurant: {
    notePh: 'e.g. date, people, occasion',
    interestPh: 'e.g. Table booking, Bulk/Party order, Catering',
    interestOptions: ['Table booking', 'Bulk / Party order', 'Catering', 'Home delivery', 'Menu enquiry'],
    itemPh: 'e.g. Order / Booking',
    competitorsPh: 'e.g. two nearby restaurants',
  },
  retail: {
    notePh: 'e.g. product, model/size, price',
    interestPh: 'e.g. Product enquiry, Model/Size, Price',
    interestOptions: ['Product enquiry', 'Price / Offer', 'Model / Size', 'Availability', 'Exchange'],
    itemPh: 'e.g. Product',
    competitorsPh: 'e.g. two other shops',
  },
  hotel: {
    notePh: 'e.g. dates, guests, package',
    interestPh: 'e.g. Room booking, Dates, Package',
    interestOptions: ['Room booking', 'Dates', 'Package / Tour', 'Group booking', 'Banquet / Event'],
    itemPh: 'e.g. Booking',
    competitorsPh: 'e.g. two other hotels',
  },
  d2c: {
    notePh: 'e.g. product, order/variant, query',
    interestPh: 'e.g. Product, Order/Variant, Query',
    interestOptions: ['Product', 'Order / Variant', 'Offer', 'Return / Exchange', 'Query'],
    itemPh: 'e.g. Order',
    competitorsPh: 'e.g. Glossier, Summer Fridays',
  },
};

/** The content pack for a business template id; falls back to `general`. */
export function packFor(businessType?: string): TemplatePack {
  return (businessType && PACKS[businessType]) || PACKS.general;
}
