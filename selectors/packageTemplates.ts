// Part K (K2) — the 6 starting service templates, pre-filled with the values
// from Sachin's 5 Dec pricing sheet. Every row and number is editable in the UI;
// these are only the defaults, used to seed a template the first time.
// Row tuple meaning: [task, qtyStarter, qtyBusiness, qtyGrowth, teamHours, sachinHours, toolsCost]

import type { ServicePackageTemplate, PackageTaskRow, PackageBilling } from '../types';

type Row = [string, number, number, number, number, number, number];

let rid = 0;
const rows = (list: Row[]): PackageTaskRow[] =>
  list.map(([task, s, b, g, th, sh, tc]) => ({
    id: `row-seed-${++rid}`,
    task,
    qtyStarter: s,
    qtyBusiness: b,
    qtyGrowth: g,
    teamHours: th,
    sachinHours: sh,
    toolsCost: tc,
  }));

const tpl = (id: string, name: string, billing: PackageBilling, list: Row[], notes?: string): ServicePackageTemplate => ({
  id,
  name,
  billing,
  notes,
  rows: rows(list),
});

export const DEFAULT_TEMPLATES: ServicePackageTemplate[] = [
  tpl('tpl-social', 'Social Media', 'Monthly', [
    ['Strategy and content calendar', 1, 1, 1, 2, 1, 0],
    ['Static post', 8, 12, 20, 1, 0.1, 30],
    ['Carousel', 0, 4, 6, 1.5, 0.15, 40],
    ['Reel (script, voice, edit)', 2, 4, 8, 3, 0.5, 150],
    ['Story', 8, 12, 20, 0.25, 0, 0],
    ['Comment and DM replies (hours)', 2, 4, 8, 1, 0, 0],
    ['Monthly report', 1, 1, 1, 1, 0.5, 0],
    ['Client calls and changes (hours)', 1, 2, 3, 1, 1, 0],
  ]),
  tpl('tpl-metaads', 'Meta Ads management', 'Monthly', [
    ['Campaign setup', 1, 1, 1, 3, 1, 0],
    ['Static ad creative', 2, 4, 6, 1, 0.25, 30],
    ['Video ad creative', 1, 2, 4, 3, 0.5, 150],
    ['Ad copy set', 2, 4, 6, 0.5, 0.25, 0],
    ['Optimisation check', 4, 8, 12, 1, 0.25, 0],
    ['Lead form + CRM connection', 1, 1, 1, 1, 0, 0],
    ['Monthly report and call', 1, 1, 1, 1, 1, 0],
  ], 'Ad budget is extra, paid by the client.'),
  tpl('tpl-seo', 'SEO', 'Monthly', [
    ['Keyword plan', 1, 1, 1, 2, 0.5, 0],
    ['Keywords tracked (per 5)', 2, 4, 8, 0.5, 0, 0],
    ['On-page fixes (per page)', 3, 6, 12, 1, 0, 0],
    ['Blog article', 2, 4, 8, 3, 0.5, 50],
    ['Backlinks / local listings (per 5)', 1, 2, 4, 2, 0, 200],
    ['Technical check', 1, 1, 1, 2, 0.5, 0],
    ['SEO tool share', 1, 1, 1, 0, 0, 1000],
    ['Monthly report', 1, 1, 1, 1, 0.5, 0],
  ]),
  tpl('tpl-gbp', 'Google Business Profile', 'Monthly', [
    ['Profile updates', 1, 1, 1, 1, 0.25, 0],
    ['Google post', 4, 8, 12, 0.5, 0, 0],
    ['Photo upload (per 10)', 1, 2, 3, 0.5, 0, 0],
    ['Review replies (per 10)', 1, 2, 4, 0.5, 0, 0],
    ['Review-request WhatsApp campaign', 0, 1, 2, 1, 0.25, 0],
    ['Q&A and local listings', 0, 1, 2, 1, 0, 0],
    ['Monthly report', 1, 1, 1, 0.5, 0.25, 0],
  ]),
  tpl('tpl-website', 'Website', 'One-Time', [
    ['Discovery and planning', 1, 1, 1, 1, 2, 0],
    ['Page design + build (per page)', 1, 6, 12, 4, 0.5, 0],
    ['Sales copy (per page)', 1, 6, 12, 1, 0.5, 50],
    ['Lead form + WhatsApp + CRM', 1, 1, 1, 2, 0.5, 0],
    ['On-page SEO (per page)', 1, 6, 12, 0.5, 0, 0],
    ['Tracking (Pixel, GA4)', 0, 1, 1, 2, 0.5, 0],
    ['Blog setup', 0, 1, 1, 2, 0, 0],
    ['Product listing (per 10)', 0, 0, 5, 3, 0, 0],
    ['Payment gateway', 0, 0, 1, 3, 1, 0],
    ['Testing, speed, launch', 1, 1, 1, 2, 1, 0],
    ['Revision round', 2, 2, 3, 2, 0.5, 0],
    ['Theme, plugins, AI tools', 1, 2, 4, 0, 0, 500],
  ], 'Domain and hosting paid by the client.'),
  tpl('tpl-software', 'Software / App development', 'One-Time', [
    ['Discovery and requirements', 0, 0, 0, 0, 0, 0],
    ['Design (per screen)', 0, 0, 0, 0, 0, 0],
    ['Build (per module / feature)', 0, 0, 0, 0, 0, 0],
    ['Admin panel', 0, 0, 0, 0, 0, 0],
    ['Integrations (payment, WhatsApp, API)', 0, 0, 0, 0, 0, 0],
    ['Testing and fixes', 0, 0, 0, 0, 0, 0],
    ['Deployment', 0, 0, 0, 0, 0, 0],
    ['Training and handover', 0, 0, 0, 0, 0, 0],
    ['Support (per month)', 0, 0, 0, 0, 0, 0],
  ], 'Fill in quantities and hours per project.'),
];

export const freshTemplate = (name: string): ServicePackageTemplate => ({
  id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: name || 'New service',
  billing: 'Monthly',
  rows: [{ id: `row-${Date.now()}`, task: 'New task', qtyStarter: 0, qtyBusiness: 0, qtyGrowth: 0, teamHours: 0, sachinHours: 0, toolsCost: 0 }],
});
