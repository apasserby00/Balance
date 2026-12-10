import assert from 'node:assert/strict';
import test from 'node:test';
import { allocate, periodAmounts, initialBudget, parseBudget, totalPercent } from './budget.ts';
test('period views project the weekly split with spare change in Savings', () => {
  const c = initialBudget.categories;
  assert.deepEqual(periodAmounts(3078.60,c,'weekly'), allocate(3078.60,c));
  assert.deepEqual(periodAmounts(3078.60,c,'annual'), [51724.8,37056,29520,11808,7344,5904,4416]);
  assert.deepEqual(periodAmounts(3078.60,c,'monthly'), [4669.6,3346,2665,1066,663,533,398]);
  for (const income of [0,0.01,1,3078.6]) for (const period of ['weekly','monthly','annual'] as const) {
    const expected = Math.round(Math.round(income*100) * (period === 'annual' ? 48 : period === 'monthly' ? 52/12 : 1));
    assert.equal(Math.round(periodAmounts(income,c,period).reduce((sum,n)=>sum+n,0)*100),expected);
  }
});
test('default plan balances and distributes AUD income', () => { assert.equal(totalPercent(initialBudget.categories), 100); assert.deepEqual(allocate(5000, initialBudget.categories), [1750,1250,1000,400,250,200,150]); });
test('fractional dollars go to Savings then final cents go to Essentials', () => {
  assert.deepEqual(allocate(3078.60, initialBudget.categories), [1077.60,772,615,246,153,123,92]);
  assert.deepEqual(allocate(0.99, initialBudget.categories), [0.99,0,0,0,0,0,0]);
});
test('Savings rounding survives reorder and rename', () => {
  const categories = [...initialBudget.categories].reverse().map(c => c.id === 'savings' ? {...c, name:'Future'} : c);
  assert.deepEqual(allocate(3078.60, categories), [92,123,153,246,615,772,1077.60]);
});
test('without Savings every cent is still allocated', () => {
  const categories = [{...initialBudget.categories[0], percent:50}, {...initialBudget.categories[2],percent:50}];
  assert.deepEqual(allocate(1.01, categories), [0.51,0.5]);
});
test('fractional allocations preserve every cent', () => { const categories = [33.33,33.33,33.34].map((percent, i) => ({...initialBudget.categories[i], percent})); for (const income of [0,0.01,1,10.03,1234.56]) assert.equal(Math.round(allocate(income,categories).reduce((a,b) => a+b,0)*100), Math.round(income*100)); });
test('invalid totals stay visible rather than being silently normalised', () => { assert.deepEqual(allocate(100,[{...initialBudget.categories[0],percent:70}]),[70]); });
test('backup roundtrip retains data and order', () => assert.deepEqual(parseBudget(JSON.parse(JSON.stringify(initialBudget))),initialBudget));
test('stored display preference survives reload', () => {
  const saved = { ...initialBudget, displayPeriod: 'annual' as const };
  assert.deepEqual(parseBudget(saved), saved);
});
test('unsafe and malformed backups are rejected', () => { for (const invalid of [null,{}, {...initialBudget,version:2},{...initialBudget,income:-1},{...initialBudget,categories:[initialBudget.categories[0],initialBudget.categories[0]]},{...initialBudget,categories:[{...initialBudget.categories[0],color:'url(x)'}]},{...initialBudget,categories:[{...initialBudget.categories[0],percent:Infinity}]}]) assert.throws(() => parseBudget(invalid)); });



test('monthly income converts to weekly and annual with exact totals', () => {
  const c = initialBudget.categories;
  assert.deepEqual(periodAmounts(3078.6,c,'monthly','monthly'), allocate(3078.6,c));
  for (const period of ['weekly','annual'] as const) {
    const amounts = periodAmounts(3078.6,c,period,'monthly');
    const target = Math.round(307860 * (period === 'annual' ? 12 : 3/13));
    assert.equal(Math.round(amounts.reduce((a,b)=>a+b,0)*100),target);
    assert.equal(amounts[1],Math.floor(amounts[1]));
  }
});
test('income settings survive storage and reject invalid defaults', () => {
  const b = {...initialBudget, period:'monthly' as const, defaultIncome:4200.50};
  assert.deepEqual(parseBudget(b),b);
  for (const defaultIncome of [-1,Infinity,NaN,1e10]) assert.throws(()=>parseBudget({...b,defaultIncome}));
});

test('custom annual weeks persist and scale weekly income', () => {
  const saved = parseBudget({ ...initialBudget, weeksPerYear: 40 });
  assert.equal(saved.weeksPerYear, 40);
  const amounts = periodAmounts(100, saved.categories, 'annual', 'weekly', saved.weeksPerYear);
  assert.equal(amounts.reduce((sum, amount) => sum + amount, 0), 4000);
});
