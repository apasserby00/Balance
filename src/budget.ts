export type Category = { id: string; name: string; percent: number; color: string; symbol: string };
export type Budget = { version: 1; income: number; defaultIncome?: number; weeksPerYear?: number; period: 'monthly' | 'fortnightly' | 'weekly'; displayPeriod?: 'weekly' | 'monthly' | 'annual'; categories: Category[] };
export const colors = ['#b9f5cc', '#b5c8ff', '#e4bbfa', '#f3ce91', '#99d9dd', '#f5a7af', '#c7dca1'];
export const DEFAULT_WEEKS_PER_YEAR = 48;
export const initialBudget: Budget = { version: 1, income: 3078.60, defaultIncome: 3078.60, period: 'weekly', categories: [
  { id: 'essentials', name: 'Essentials', percent: 35, color: colors[0], symbol: '⌂' },
  { id: 'savings', name: 'Savings', percent: 25, color: colors[1], symbol: '◇' },
  { id: 'service', name: 'Service', percent: 20, color: colors[2], symbol: '♡' },
  { id: 'travel', name: 'Travel', percent: 8, color: colors[3], symbol: '✈' },
  { id: 'fun', name: 'Fun', percent: 5, color: colors[4], symbol: '✳' },
  { id: 'emergency', name: 'Emergency', percent: 4, color: colors[5], symbol: '+' },
  { id: 'planned', name: 'Planned Expenses', percent: 3, color: colors[6], symbol: '▦' },
] };
export const totalPercent = (categories: Category[]) => Math.round(categories.reduce((sum, c) => sum + c.percent, 0) * 100) / 100;
export const money = (amount: number) => new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(amount);
export type BucketPeriod = 'weekly' | 'monthly' | 'annual';
function moveSavingsCents(amounts: number[], categories: Category[], savingsIndex: number): number[] {
  const idIndex = categories.findIndex(c => c.id === 'essentials');
  const essentialsIndex = idIndex >= 0 ? idIndex : categories.findIndex(c => c.name.trim().toLowerCase() === 'essentials');
  if (essentialsIndex >= 0 && essentialsIndex !== savingsIndex) {
    const remainder = amounts[savingsIndex] % 100;
    amounts[savingsIndex] -= remainder;
    amounts[essentialsIndex] += remainder;
  }
  return amounts;
}
export function periodAmounts(income: number, categories: Category[], period: BucketPeriod, incomePeriod: 'weekly' | 'monthly' = 'weekly', weeksPerYear = DEFAULT_WEEKS_PER_YEAR): number[] {
  const weekly = allocate(income, categories);
  if (period === incomePeriod) return weekly;
  const numerator = incomePeriod === 'monthly' ? (period === 'annual' ? 12 : 3) : (period === 'annual' ? weeksPerYear : 13);
  const denominator = incomePeriod === 'monthly' ? (period === 'annual' ? 1 : 13) : (period === 'annual' ? 1 : 3);
  const factor = numerator / denominator;
  const values = weekly.map(amount => Math.round(amount * 100 * factor));
  const savings = categories.findIndex(c => c.id === 'savings');
  const savingsIndex = savings >= 0 ? savings : categories.findIndex(c => c.name.trim().toLowerCase() === 'savings');
  if (totalPercent(categories) === 100 && savingsIndex >= 0) {
    // Project the weekly split, then put fractional dollars into Savings.
    const target = Math.round(Math.round(income * 100) * factor);
    const others = weekly.map((amount, i) => i === savingsIndex ? 0 : Math.floor(Math.round(amount * 100) * numerator / (denominator * 100)) * 100);
    others[savingsIndex] = target - others.reduce((sum, cents) => sum + cents, 0);
    return moveSavingsCents(others, categories, savingsIndex).map(cents => cents / 100);
  }
  if (totalPercent(categories) === 100 && values.length) {
    const target = Math.round(Math.round(income * 100) * factor);
    values[values.length - 1] += target - values.reduce((sum, cents) => sum + cents, 0);
  }
  return values.map(cents => cents / 100);
}
// Round down into Savings, then move Savings' final cents into Essentials.
// Without Savings, retain cent-accurate allocations instead of losing money.
export function allocate(income: number, categories: Category[]): number[] {
  const cents = Math.round(income * 100);
  const savings = categories.findIndex(c => c.id === 'savings');
  const savingsIndex = savings >= 0 ? savings : categories.findIndex(c => c.name.trim().toLowerCase() === 'savings');
  if (totalPercent(categories) === 100 && savingsIndex >= 0) {
    const wholeDollars = categories.map((c, i) => i === savingsIndex ? 0 : Math.floor(cents * Math.round(c.percent * 100) / 1_000_000));
    const otherCents = wholeDollars.reduce((sum, dollars) => sum + dollars * 100, 0);
    const result = wholeDollars.map(dollars => dollars * 100);
    result[savingsIndex] = cents - otherCents;
    return moveSavingsCents(result, categories, savingsIndex).map(amount => amount / 100);
  }
  const raw = categories.map(c => cents * c.percent / 100);
  const result = raw.map(Math.floor);
  if (totalPercent(categories) === 100) {
    const order = raw.map((n, i) => ({ i, remainder: n - result[i] })).sort((a, b) => b.remainder - a.remainder);
    const remaining = cents - result.reduce((a, b) => a + b, 0);
    for (let i = 0; i < remaining; i++) result[order[i % order.length].i]++;
  }
  return result.map(n => n / 100);
}
export function isValidWeeksPerYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 53;
}

export function parseBudget(value: unknown): Budget {
  if (!value || typeof value !== 'object') throw new Error('This file is not a Balance backup.');
  const b = value as Budget;
  if (b.version !== 1 || !Number.isFinite(b.income) || b.income < 0 || b.income > 1e9 || !['monthly', 'fortnightly', 'weekly'].includes(b.period) || !Array.isArray(b.categories) || b.categories.length > 50) throw new Error('Invalid or unsupported backup.');
  if (b.defaultIncome !== undefined && (!Number.isFinite(b.defaultIncome) || b.defaultIncome < 0 || b.defaultIncome > 1e9)) throw new Error('Invalid default income.');
  const ids = new Set<string>();
  const categories = b.categories.map(c => {
    if (!c || typeof c.id !== 'string' || !c.id || ids.has(c.id) || typeof c.name !== 'string' || !c.name.trim() || c.name.length > 40 || !Number.isFinite(c.percent) || c.percent < 0 || c.percent > 100 || Math.abs(c.percent * 100 - Math.round(c.percent * 100)) > 1e-6 || !/^#[0-9a-f]{6}$/i.test(c.color) || typeof c.symbol !== 'string' || c.symbol.length > 8) throw new Error('The backup contains an invalid category.');
    ids.add(c.id); return { id: c.id, name: c.name.trim(), percent: c.percent, color: c.color, symbol: c.symbol };
  });
  return { version: 1, income: Math.round(b.income * 100) / 100, period: b.period, ...(isValidWeeksPerYear(b.weeksPerYear) ? { weeksPerYear: b.weeksPerYear } : {}), ...(b.defaultIncome !== undefined ? { defaultIncome: Math.round(b.defaultIncome * 100) / 100 } : {}), ...(b.displayPeriod === 'weekly' || b.displayPeriod === 'monthly' || b.displayPeriod === 'annual' ? { displayPeriod: b.displayPeriod } : {}), categories };
}
