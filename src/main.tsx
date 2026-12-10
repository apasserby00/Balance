import { CalendarDays, Check, Diamond, Ellipsis, HeartHandshake, House, PiggyBank, Plane, Plus, RotateCcw, Settings, ShieldPlus, Sparkles, X, type LucideIcon } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { DEFAULT_WEEKS_PER_YEAR, isValidWeeksPerYear, periodAmounts, colors, initialBudget, money, totalPercent, type Budget, type Category } from './budget';
import { readBudget, saveBudget } from './storage';
import './style.css';

const iconProps = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const;
const categoryIcons: Partial<Record<string, LucideIcon>> = {
  essentials: House,
  savings: PiggyBank,
  service: HeartHandshake,
  travel: Plane,
  fun: Sparkles,
  emergency: ShieldPlus,
  planned: CalendarDays,
};

function CategoryIcon({ category }: { category: Category }) {
  const Icon = categoryIcons[category.id] ?? Diamond;
  return <Icon {...iconProps} />;
}

function App() {
  const [budget, setBudget] = useState<Budget>(initialBudget);
  const [loaded, setLoaded] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState(false);
  useEffect(() => {
    readBudget().then(saved => {
      if (saved) {
        const old = [['essentials',50],['savings',20],['lifestyle',15],['investing',10],['giving',5]];
        const demo = saved.categories.length === old.length && old.every(([id,percent]) => saved.categories.some(c => c.id === id && c.percent === percent));
        setBudget({ ...saved, period: saved.period === 'monthly' ? 'monthly' : 'weekly', defaultIncome: saved.defaultIncome ?? 3078.60, categories: demo ? initialBudget.categories : saved.categories });
      }
      setLoaded(true);
    }).catch(() => { setStorageFailed(true); setLoaded(true); });
  }, []);
  useEffect(() => {
    if (!loaded || storageFailed) return;
    const timer = setTimeout(() => { saveBudget(budget).catch(() => setStorageFailed(true)); }, 180);
    return () => clearTimeout(timer);
  }, [budget, loaded, storageFailed]);
  const defaultIncome = budget.defaultIncome ?? initialBudget.income;
  const total = totalPercent(budget.categories);
  const incomePeriod = budget.period === 'monthly' ? 'monthly' : 'weekly';
  const amounts = periodAmounts(budget.income, budget.categories, incomePeriod, incomePeriod);
  const viewPeriod = budget.displayPeriod && budget.displayPeriod !== incomePeriod ? budget.displayPeriod : incomePeriod === 'weekly' ? 'monthly' : 'weekly';
  const weeksPerYear = budget.weeksPerYear ?? DEFAULT_WEEKS_PER_YEAR;
  const secondaryAmounts = periodAmounts(budget.income, budget.categories, viewPeriod, incomePeriod, weeksPerYear);
  const changeCategories = (categories: Category[]) => setBudget(b => ({ ...b, categories }));
  function move(index: number, direction: number) {
    const items = [...budget.categories];
    [items[index], items[index + direction]] = [items[index + direction], items[index]];
    changeCategories(items);
  }
  if (!loaded) return <p className="loading">Loading…</p>;
  return <MotionConfig reducedMotion="user"><main className="budget-app">
    <section className="income-panel" aria-label="Income">
      <div className="income-heading">
        <label htmlFor="income">{incomePeriod === 'weekly' ? 'Weekly' : 'Monthly'} income <span>AUD</span></label>
        <div className="income-actions">
          {budget.income !== defaultIncome && (
            <button className="icon-button" aria-label="Reset income to default" title={`Reset to ${money(defaultIncome)}`} onClick={() => setBudget(b => ({ ...b, income: defaultIncome }))}><RotateCcw {...iconProps} /></button>
          )}
          <button className="icon-button" aria-label="Settings" onClick={() => setSettings(true)}><Settings {...iconProps} /></button>
        </div>
      </div>
      <div className="income-input"><span aria-hidden="true">$</span><input id="income" aria-label="Income in Australian dollars" type="number" inputMode="decimal" onWheel={e => e.currentTarget.blur()} min="0" max="1000000000" step="0.01" placeholder="0" value={budget.income || ''} onChange={e => { const income = Number(e.target.value); if (Number.isFinite(income) && income >= 0 && income <= 1e9) setBudget(b => ({ ...b, income: Math.round(income * 100) / 100 })); }}/></div>
    </section>
    {storageFailed && <div className="warning" role="alert">Unable to save on this device. Changes will be lost when you close the app.</div>}
    {total !== 100 && <div className="warning" role="alert">Allocations total {total}%. Adjust to 100%.</div>}
    <section className="buckets" aria-label="Categories"><AnimatePresence initial={false}>{budget.categories.map((category, index) => <motion.button layout key={category.id} className="bucket" onClick={() => setEditing(category)} aria-label={`Edit ${category.name}, ${category.percent}%, ${money(amounts[index])} ${incomePeriod}, ${money(secondaryAmounts[index])} ${viewPeriod}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
      <span className="category-symbol" style={{ color: category.color, background: `${category.color}12` }} aria-hidden="true"><CategoryIcon category={category} /></span>
      <span className="bucket-label"><span>{category.name}</span><span className="percentage">{category.percent}%</span></span>
      <span className="bucket-values"><strong>{money(amounts[index])}</strong><span className="secondary-amount">{money(secondaryAmounts[index])} <span>{viewPeriod === 'monthly' ? '/ mo' : viewPeriod === 'weekly' ? '/ wk' : '/ yr'}</span></span></span><span className="edit-mark" aria-hidden="true"><Ellipsis {...iconProps} /></span>
    </motion.button>)}</AnimatePresence></section>
    <button className="add-category" disabled={budget.categories.length >= 50} onClick={() => setAdding(true)}><Plus {...iconProps} /> Add category</button>
    {(editing || adding) && <CategoryDialog category={editing} onClose={() => { setEditing(null); setAdding(false); }} onSave={category => { changeCategories(editing ? budget.categories.map(c => c.id === category.id ? category : c) : [...budget.categories, category]); setEditing(null); setAdding(false); }} onDelete={editing ? () => { changeCategories(budget.categories.filter(c => c.id !== editing.id)); setEditing(null); } : undefined} onMove={editing ? direction => move(budget.categories.findIndex(c => c.id === editing.id), direction) : undefined} canMoveUp={!!editing && budget.categories[0]?.id !== editing.id} canMoveDown={!!editing && budget.categories.at(-1)?.id !== editing.id}/>} 
    {settings && <Modal title="Settings" onClose={() => setSettings(false)}>
      <p>Income frequency</p><div className="period-toggle" role="group" aria-label="Income frequency">{(['weekly', 'monthly'] as const).map(period => <button key={period} aria-pressed={incomePeriod === period} onClick={() => setBudget(b => ({ ...b, period }))}>{period === 'weekly' ? 'Weekly' : 'Monthly'}</button>)}</div>
      <label>Default income (AUD)<input type="number" inputMode="decimal" min="0" max="1000000000" step="0.01" value={defaultIncome} onWheel={e => e.currentTarget.blur()} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= 0 && n <= 1e9) setBudget(b => ({ ...b, defaultIncome: Math.round(n * 100) / 100 })); }}/></label>
      <label>Weeks per year<input type="number" inputMode="numeric" min="1" max="53" step="1" defaultValue={weeksPerYear}
        onChange={e => {
          const value = e.currentTarget.valueAsNumber;
          if (isValidWeeksPerYear(value)) setBudget(b => ({ ...b, weeksPerYear: value }));
        }}
        onBlur={e => { e.currentTarget.value = String(weeksPerYear); }}
        onWheel={e => e.currentTarget.blur()}
      /></label>
      <p>Show beneath {incomePeriod} amounts</p><div className="period-toggle" role="group" aria-label="Additional bucket amounts">{([incomePeriod === 'weekly' ? 'monthly' : 'weekly', 'annual'] as const).map(period => <button key={period} aria-pressed={viewPeriod === period} onClick={() => setBudget(b => ({ ...b, displayPeriod: period }))}>{period[0].toUpperCase() + period.slice(1)}</button>)}</div>
    </Modal>}
  </main></MotionConfig>;
}
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const el = ref.current; const previous = document.activeElement as HTMLElement; el?.showModal(); return () => { el?.close(); previous?.focus(); }; }, []);
  return <dialog ref={ref} className="modal" onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="modal-title"><div><div className="modal-heading"><h2 id="modal-title">{title}</h2><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X {...iconProps} /></button></div>{children}</div></dialog>;
}
function CategoryDialog({ category, onClose, onSave, onDelete, onMove, canMoveUp, canMoveDown }: { category: Category | null; onClose: () => void; onSave: (c: Category) => void; onDelete?: () => void; onMove?: (direction: number) => void; canMoveUp: boolean; canMoveDown: boolean }) {
  const [name, setName] = useState(category?.name ?? ''); const [percent, setPercent] = useState(String(category?.percent ?? 0)); const [color, setColor] = useState(category?.color ?? colors[0]); const [deleting, setDeleting] = useState(false);
  return <Modal title={deleting ? 'Delete this category?' : category ? 'Edit category' : 'Add category'} onClose={onClose}>{deleting ? <><p>Remove {name} from your plan? You can add it again later.</p><div className="dialog-actions"><button className="button secondary" onClick={() => setDeleting(false)}>Keep category</button><button className="button danger" onClick={onDelete}>Delete category</button></div></> : <form onSubmit={e => { e.preventDefault(); if (!name.trim()) return; onSave({ id: category?.id ?? crypto.randomUUID(), name: name.trim(), percent: Number(percent), color, symbol: category?.symbol ?? '◇' }); }}><label>Category name<input autoFocus required maxLength={40} value={name} onChange={e => setName(e.target.value)} placeholder="Category name"/></label><label>Allocation <span className="muted">(%)</span><input required type="number" onWheel={e => e.currentTarget.blur()} min="0" max="100" step="0.01" value={percent} onChange={e => setPercent(e.target.value)}/></label><fieldset><legend>Colour</legend><div className="swatches">{colors.map((c, i) => <button key={c} type="button" aria-label={['Mint','Blue','Lilac','Gold','Teal','Rose','Green'][i]} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)}>{color === c && <Check {...iconProps} />}</button>)}</div></fieldset><div className="reorder-actions">{onMove && <><button type="button" className="button secondary" disabled={!canMoveUp} onClick={() => onMove(-1)}>Move up</button><button type="button" className="button secondary" disabled={!canMoveDown} onClick={() => onMove(1)}>Move down</button></>}</div><div className="dialog-actions">{onDelete && <button type="button" className="text-danger" onClick={() => setDeleting(true)}>Delete</button>}<button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" type="submit">{category ? 'Save changes' : 'Add category'}</button></div></form>}</Modal>;
}
createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
if ('serviceWorker' in navigator && import.meta.env.PROD) window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* Installation can be retried on the next visit. */ }); });



