// Part K — Package Builder pricing engine (pure functions, no UI).
// Mirrors Sachin's 5 Dec "Package Pricing Calculator" sheet exactly:
//   team cost/hour = salary ÷ hours; total cost = team-hours×team-rate +
//   Sachin-hours×his-rate + tools + overhead; price = round-up(cost ÷ (1−margin))
//   to the nearest round-to, minus 1 (so it ends in 999). Never shown to clients.

import type { PackageRates, PackageTaskRow, ServicePackageTemplate } from '../types';

export const DEFAULT_RATES: PackageRates = {
  salaryPerMonth: 20000,
  hoursPerMonth: 160,
  sachinHourValue: 500,
  targetMargin: 0.6,
  minMargin: 0.4,
  roundTo: 1000,
  overheadPerClient: 0,
};

export type PackageTier = 'starter' | 'business' | 'growth';

/** Team cost for one hour = monthly salary ÷ working hours per month. */
export const teamCostPerHour = (r: PackageRates): number =>
  r.hoursPerMonth > 0 ? r.salaryPerMonth / r.hoursPerMonth : 0;

const qtyOf = (row: PackageTaskRow, tier: PackageTier): number =>
  tier === 'starter' ? row.qtyStarter : tier === 'business' ? row.qtyBusiness : row.qtyGrowth;

export interface TierTotals {
  teamHours: number;
  sachinHours: number;
  tools: number;
}

/** Sum the per-unit effort across all rows for one tier. */
export function tierTotals(rows: PackageTaskRow[], tier: PackageTier): TierTotals {
  let teamHours = 0, sachinHours = 0, tools = 0;
  for (const row of rows) {
    const q = qtyOf(row, tier) || 0;
    teamHours += q * (row.teamHours || 0);
    sachinHours += q * (row.sachinHours || 0);
    tools += q * (row.toolsCost || 0);
  }
  return { teamHours, sachinHours, tools };
}

export interface TierPricing extends TierTotals {
  cost: number;           // total cost before margin
  price: number;          // selling price (ends in 999), before GST
  profit: number;         // price − cost
  actualMargin: number;   // profit ÷ price (0..1)
  marginUsed: number;     // the margin applied (0..1)
  clientsPerMember: number; // team hours available ÷ team hours of this package
}

/** Full pricing for one tier. Pass marginOverride for the live "what if" slider. */
export function priceTier(
  rows: PackageTaskRow[],
  tier: PackageTier,
  rates: PackageRates,
  marginOverride?: number,
): TierPricing {
  const totals = tierTotals(rows, tier);
  const cost =
    totals.teamHours * teamCostPerHour(rates) +
    totals.sachinHours * rates.sachinHourValue +
    totals.tools +
    (rates.overheadPerClient || 0);

  const margin = typeof marginOverride === 'number' ? marginOverride : rates.targetMargin;
  const roundTo = rates.roundTo > 0 ? rates.roundTo : 1;
  const raw = margin < 1 ? cost / (1 - margin) : cost;
  const rounded = Math.ceil(raw / roundTo) * roundTo;
  const price = Math.max(0, rounded - 1); // ends in 999

  const profit = price - cost;
  const actualMargin = price > 0 ? profit / price : 0;
  const clientsPerMember = totals.teamHours > 0 ? rates.hoursPerMonth / totals.teamHours : 0;

  return { ...totals, cost, price, profit, actualMargin, marginUsed: margin, clientsPerMember };
}

/** Price all three tiers of a template at once. */
export function priceTemplate(tpl: ServicePackageTemplate, rates: PackageRates) {
  return {
    starter: priceTier(tpl.rows, 'starter', rates),
    business: priceTier(tpl.rows, 'business', rates),
    growth: priceTier(tpl.rows, 'growth', rates),
  };
}

/** For a custom/typed price, what margin does it give? (for the discount check) */
export function marginForPrice(rows: PackageTaskRow[], tier: PackageTier, rates: PackageRates, price: number) {
  const { cost } = priceTier(rows, tier, rates);
  const margin = price > 0 ? (price - cost) / price : 0;
  return { cost, profit: price - cost, margin };
}
