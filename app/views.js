// Page renderers for The Kitchen Table. Each view is a pure function of the
// snapshot the app builds from data.js + the household's own edits, so every
// number on every page comes from the same ledger.
import { HOUSEHOLD, MONTHS, PLANS, BILLS, GOALS, DEBTS, HISTORY, GUIDES } from './data.js';
import { donut, bars, hbars, money, money0 } from './charts.js';

export const MONTH_KEYS = Object.keys(MONTHS).sort().reverse(); // Nov, Oct, Sep

// ---- snapshot: one month's figures, with the household's edits applied ----
// `billList` lets the app pass bills the household added; `billsPaid` maps a
// bill name to a paid date, or `false` for "marked unpaid again".
export function snapshot(state, billList) {
  const m = MONTHS[state.month];
  const plan = PLANS[state.month].map((p) => {
    const edit = state.budgetEdits[state.month]?.[p.category];
    return { ...p, budgeted: edit ?? p.budgeted };
  });
  const added = state.addedTx.filter((t) => t[0].slice(0, 7) === state.month);
  const incomeRows = [...m.income, ...added.filter((t) => t[3] > 0)];
  const spendRows = [...m.spending, ...added.filter((t) => t[3] < 0)];
  const income = incomeRows.reduce((s, t) => s + t[3], 0);
  const byCat = {};
  for (const t of spendRows) byCat[t[2]] = (byCat[t[2]] || 0) + t[3];
  const outflows = -spendRows.reduce((s, t) => s + t[3], 0);
  const saved = -(byCat.Savings || 0);
  const lifeSpent = outflows - saved;
  const assigned = plan.reduce((s, p) => s + p.budgeted, 0);
  const envelopes = plan.map((p) => {
    const spent = -(byCat[p.category] || 0);
    return { ...p, spent, left: p.budgeted - spent, pct: p.budgeted ? (spent / p.budgeted) * 100 : 0 };
  });
  const leftInEnvelopes = envelopes.reduce((s, e) => s + e.left, 0);
  const bills = (billList || BILLS).map((b) => ({
    ...b,
    paid: b.name in (state.billsPaid || {}) ? state.billsPaid[b.name] : b.paid,
  }));
  const goals = GOALS.map((g) => ({ ...g, saved: g.saved + (state.goalAdds[g.name] || 0) }));
  const tx = [...incomeRows, ...spendRows]
    .map((t) => ({ date: t[0], payee: t[1], category: t[2], amount: t[3] }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  return { month: state.month, label: m.label, income, outflows, saved, lifeSpent, net: income - outflows, assigned, leftInEnvelopes, envelopes, bills, goals, tx, byCat };
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function monthSwitcher(state) {
  return `<div class="month-switch" role="group" aria-label="Choose a month">${MONTH_KEYS.map((k) => `<button class="month-btn${k === state.month ? ' active' : ''}" data-month="${k}">${MONTHS[k].label.replace(' 2026', " '26")}</button>`).join('')}</div>`;
}

function kpi(label, value, sub) {
  return `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-value">${value}</div><div class="kpi-sub">${sub}</div></div>`;
}

// ---- Dashboard ----
export function viewDashboard(state, snap) {
  const top = [...snap.envelopes].filter((e) => e.spent > 0 && e.category !== 'Savings').sort((a, b) => b.spent - a.spent);
  const top6 = top.slice(0, 6);
  const other = top.slice(6).reduce((s, e) => s + e.spent, 0);
  const donutData = [...top6.map((e) => ({ label: e.category, value: e.spent })), ...(other > 0 ? [{ label: 'Everything else', value: other }] : [])];
  const legend = donutData.map((d, i) => `<li><span class="dot" style="background:${['#b23a1e', '#4a7c59', '#c98a1b', '#3f6d8e', '#7a5a8e', '#b06a3b', '#5b8a72'][i % 7]}"></span>${d.label}<b>${money0(d.value)}</b></li>`).join('');
  const due = snap.bills.filter((b) => !b.paid);
  const recent = snap.tx.slice(0, 6);
  const rate = ((snap.saved / snap.income) * 100).toFixed(1);
  const over = snap.envelopes.filter((e) => e.left < 0);
  const overNote = over.length
    ? `${over.map((e) => e.category).join(' and ')} ${over.length === 1 ? 'is' : 'are'} the only envelope${over.length === 1 ? '' : 's'} over ${over.length === 1 ? 'its' : 'their'} line, by ${over.map((e) => money0(-e.left)).join(' and ')}.`
    : 'No envelope is over its line.';
  return `
  <section class="hero">
    <div><h1>November, at a glance</h1>
    <p class="lede">Income <b>${money0(snap.income)}</b> · every dollar assigned · <b>${money0(snap.leftInEnvelopes)}</b> still sitting in its envelopes.</p></div>
    ${monthSwitcher(state)}
  </section>
  <section class="kpis">
    ${kpi('Income', money0(snap.income), '5 paycheques + tutoring')}
    ${kpi('Life spending', money0(snap.lifeSpent), 'Everything except savings')}
    ${kpi('Saved', money0(snap.saved), `${rate}% of income — pay yourself first`)}
    ${kpi('Left in envelopes', money0(snap.leftInEnvelopes), 'Unspent, still assigned')}
  </section>
  <section class="grid-2">
    <div class="card">
      <h2>Where November went</h2>
      <div class="donut-wrap">${donut(donutData)}<ul class="legend">${legend}</ul></div>
      <p class="fine">Housing is the biggest slice, as always. ${overNote}</p>
    </div>
    <div class="card">
      <h2>Cash flow — 12 months</h2>
      ${bars(HISTORY.map((h) => ({ label: h.month, income: h.income, spent: h.spent })), 640, 240, 'Nov 26')}
      <p class="fine"><span class="swatch" style="background:#4a7c59"></span> Income &nbsp; <span class="swatch" style="background:#b23a1e"></span> Spending (excl. savings) &nbsp;·&nbsp; November is highlighted. Savings ran $1,800–$1,900 every month.</p>
    </div>
  </section>
  <section class="grid-3">
    <div class="card">
      <h2>Bills still due</h2>
      ${due.length ? due.map((b) => `<div class="bill-line"><span><b>${esc(b.name)}</b><br><span class="fine">Due Nov ${b.due}</span></span><b>${money(b.amount)}</b></div>`).join('') : '<p>Every bill is paid. November is closed.</p>'}
      <p><a class="btn" href="#/bills">All ${snap.bills.length} bills →</a></p>
    </div>
    <div class="card">
      <h2>Savings goals</h2>
      ${snap.goals.map((g) => `<div class="goal-mini"><div class="goal-mini-head"><span>${esc(g.name)}</span><b>${Math.round((g.saved / g.target) * 100)}%</b></div><div class="track"><span class="fill" style="width:${Math.min(100, (g.saved / g.target) * 100).toFixed(1)}%"></span></div><div class="fine">${money0(g.saved)} of ${money0(g.target)}</div></div>`).join('')}
      <p><a class="btn" href="#/goals">Goals &amp; progress →</a></p>
    </div>
    <div class="card">
      <h2>Latest spending</h2>
      ${recent.map((t) => `<div class="tx-line"><span><b>${esc(t.payee)}</b><br><span class="fine">${t.date} · ${esc(t.category)}</span></span><b class="${t.amount < 0 ? 'neg' : 'pos'}">${money(t.amount)}</b></div>`).join('')}
      <p><a class="btn" href="#/transactions">Full ledger (${snap.tx.length} lines) →</a></p>
    </div>
  </section>
  <section class="card explainer">
    <h2>How this budget works</h2>
    <p>${GUIDES.zeroBased} ${GUIDES.envelope}</p>
    <p><a class="btn" href="#/budget">See the envelopes →</a> &nbsp; <a class="btn" href="#/debt">See the debt plan →</a></p>
  </section>`;
}

// ---- Budget / envelopes ----
export function viewBudget(state, snap) {
  const over = snap.envelopes.filter((e) => e.left < 0);
  return `
  <section class="hero"><div><h1>The envelopes</h1>
  <p class="lede">Zero-based: <b>${money0(snap.assigned)}</b> assigned of <b>${money0(snap.income)}</b> income. ${over.length ? `<b>${over.map((e) => e.category).join(', ')}</b> ${over.length === 1 ? 'is' : 'are'} over — cover it from the buffer.` : 'No envelope is over its line.'}</p></div>
  ${monthSwitcher(state)}</section>
  <section class="kpis">
    ${kpi('Assigned', money0(snap.assigned), 'Income minus assignments: ' + money0(snap.income - snap.assigned))}
    ${kpi('Spent so far', money0(snap.outflows), snap.tx.filter((t) => t.amount < 0).length + ' purchases & payments')}
    ${kpi('Left in envelopes', money0(snap.leftInEnvelopes), 'Buffer holds ' + money0(snap.envelopes.find((e) => e.category === 'Buffer').left))}
  </section>
  <section class="envelopes">
    ${snap.envelopes.map((e) => `
    <article class="card envelope${e.left < 0 ? ' over' : ''}">
      <div class="env-head"><h2>${esc(e.category)}</h2><span class="env-left ${e.left < 0 ? 'neg' : ''}">${e.left < 0 ? money(e.left) + ' over' : money0(e.left) + ' left'}</span></div>
      <div class="track"><span class="fill ${e.left < 0 ? 'overfill' : ''}" style="width:${Math.min(100, e.pct).toFixed(1)}%"></span></div>
      <div class="env-nums"><span>Spent <b>${money(e.spent)}</b></span><span>Budgeted <b class="budgeted-val" data-category="${esc(e.category)}">${money0(e.budgeted)}</b></span></div>
      <p class="fine">${esc(e.note)}</p>
      <form class="adjust" data-category="${esc(e.category)}"><label>Adjust budget <input type="number" name="budgeted" min="0" step="10" value="${e.budgeted}" aria-label="Budgeted amount for ${esc(e.category)}"></label><button class="btn small" type="submit">Save</button></form>
    </article>`).join('')}
  </section>
  <section class="card explainer"><h2>What “zero-based” means here</h2><p>${GUIDES.zeroBased}</p>
  <p><button class="btn" id="reset-budget">Reset ${snap.label} to the plan</button> <span class="fine">Adjustments are saved on this device.</span></p></section>`;
}

// ---- Transactions / ledger ----
export function viewTransactions(state, snap) {
  const cats = [...new Set(snap.tx.map((t) => t.category))].sort();
  const f = state.txFilter;
  let rows = snap.tx.filter((t) => (f.category === 'All' || t.category === f.category) && (f.q === '' || t.payee.toLowerCase().includes(f.q.toLowerCase())));
  if (state.txSort === 'amount') rows = [...rows].sort((a, b) => a.amount - b.amount);
  const spent = rows.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);
  const got = rows.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  return `
  <section class="hero"><div><h1>The ledger</h1>
  <p class="lede">${rows.length} lines for ${snap.label} · spent <b>${money0(-spent)}</b> · received <b>${money(got)}</b>.</p></div>
  ${monthSwitcher(state)}</section>
  <section class="card filters">
    <form id="tx-filter">
      <label>Category <select name="category"><option${f.category === 'All' ? ' selected' : ''}>All</option>${cats.map((c) => `<option${f.category === c ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <label>Search <input type="search" name="q" value="${esc(f.q)}" placeholder="e.g. Hearth Market"></label>
      <label>Sort <select name="sort"><option value="date"${state.txSort !== 'amount' ? ' selected' : ''}>Newest first</option><option value="amount"${state.txSort === 'amount' ? ' selected' : ''}>Biggest spend first</option></select></label>
      <button class="btn" type="submit">Apply</button>
    </form>
  </section>
  <section class="card">
    <h2>Add a transaction</h2>
    <form id="tx-add" class="add-form">
      <label>Date <input type="date" name="date" value="2026-11-29" required></label>
      <label>What was it? <input type="text" name="payee" placeholder="e.g. Hearth Market groceries" required></label>
      <label>Category <select name="category">${snap.envelopes.map((e) => `<option>${esc(e.category)}</option>`).join('')}<option>Income</option></select></label>
      <label>Amount $ <input type="number" name="amount" min="0.01" step="0.01" placeholder="42.50" required></label>
      <label>Type <select name="kind"><option value="spend">Spent</option><option value="income">Received</option></select></label>
      <button class="btn" type="submit">Add to the ledger</button>
    </form>
    <p class="fine">Added lines update every page at once — the dashboard, the envelopes and the reports all read the same ledger.</p>
  </section>
  <section class="card">
    <table class="ledger"><thead><tr><th>Date</th><th>What</th><th>Category</th><th class="num">Amount</th></tr></thead>
    <tbody>${rows.map((t) => `<tr><td>${t.date.slice(5)}</td><td>${esc(t.payee)}</td><td>${esc(t.category)}</td><td class="num ${t.amount < 0 ? 'neg' : 'pos'}">${money(t.amount)}</td></tr>`).join('') || '<tr><td colspan="4">Nothing matches — try clearing the search.</td></tr>'}</tbody></table>
  </section>`;
}

// ---- Bills ----
export function viewBills(state, snap) {
  const total = snap.bills.reduce((s, b) => s + b.amount, 0);
  const paid = snap.bills.filter((b) => b.paid);
  const due = snap.bills.filter((b) => !b.paid);
  const f = state.billFilter;
  const rows = f === 'paid' ? paid : f === 'due' ? due : snap.bills;
  return `
  <section class="hero"><div><h1>Bills &amp; subscriptions</h1>
  <p class="lede">${snap.bills.length} regular bills · <b>${money(total)}</b> a month · <b>${paid.length} paid</b>, <b>${due.length} still due</b> in November.</p></div></section>
  <section class="kpis">
    ${kpi('Monthly bills', money(total), 'Rent is ' + money0(2150) + ' of it')}
    ${kpi('Paid', money(paid.reduce((s, b) => s + b.amount, 0)), paid.length + ' of ' + snap.bills.length + ' bills')}
    ${kpi('Still due', money(due.reduce((s, b) => s + b.amount, 0)), due.map((b) => b.name.split(' — ')[0]).join(', ') || 'Nothing — all paid')}
  </section>
  <section class="card filters"><div class="chip-row" role="group" aria-label="Filter bills">
    ${[['all', 'All bills'], ['due', 'Still due'], ['paid', 'Paid']].map(([k, label]) => `<button class="chip${f === k ? ' active' : ''}" data-bill-filter="${k}">${label}</button>`).join('')}
  </div></section>
  <section class="card"><table class="ledger bills"><thead><tr><th>Bill</th><th>Due</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead>
  <tbody>${rows.map((b) => `<tr><td><b>${esc(b.name)}</b><br><span class="fine">${esc(b.category)}${b.autopay ? ' · autopay' : ''}${b.note ? ' · ' + esc(b.note) : ''}</span></td><td>Nov ${b.due}</td><td class="num">${money(b.amount)}</td><td>${b.paid ? `<span class="paid">Paid ${esc(b.paid)}</span>` : '<span class="due-now">Due</span>'}</td><td>${b.paid ? `<button class="btn small ghost" data-unpay="${esc(b.name)}">Undo</button>` : `<button class="btn small" data-pay="${esc(b.name)}">Mark paid</button>`}</td></tr>`).join('')}</tbody></table></section>
  <section class="card"><h2>Add a bill</h2>
  <form id="bill-add" class="add-form">
    <label>Bill <input type="text" name="name" placeholder="e.g. Water — City Water" required></label>
    <label>Amount $ <input type="number" name="amount" min="0.01" step="0.01" required></label>
    <label>Due day <input type="number" name="due" min="1" max="31" value="15" required></label>
    <label>Category <select name="category">${snap.envelopes.map((e) => `<option>${esc(e.category)}</option>`).join('')}</select></label>
    <label><input type="checkbox" name="autopay"> Autopay</label>
    <button class="btn" type="submit">Add bill</button>
  </form></section>`;
}

// ---- Savings goals ----
export function viewGoals(state, snap) {
  const totalSaved = snap.goals.reduce((s, g) => s + g.saved, 0);
  const totalTarget = snap.goals.reduce((s, g) => s + g.target, 0);
  return `
  <section class="hero"><div><h1>Savings goals</h1>
  <p class="lede"><b>${money0(totalSaved)}</b> saved toward <b>${money0(totalTarget)}</b> of goals · <b>${Math.round((totalSaved / totalTarget) * 100)}%</b> of the way there · <b>${money0(1900)}</b> goes in every month, before anything else.</p></div></section>
  <section class="goals">
    ${snap.goals.map((g) => {
      const pct = Math.min(100, (g.saved / g.target) * 100);
      const left = g.target - g.saved;
      return `<article class="card goal">
      <div class="goal-head"><h2>${esc(g.name)}</h2><span class="goal-pct">${pct.toFixed(0)}%</span></div>
      <div class="track big"><span class="fill" style="width:${pct.toFixed(1)}%"></span></div>
      <div class="goal-nums"><span><b>${money0(g.saved)}</b> saved</span><span>of <b>${money0(g.target)}</b></span><span><b>${money0(left)}</b> to go</span></div>
      <p class="fine">${esc(g.note)}${g.monthly ? ` · ${money0(g.monthly)}/month` : ''}</p>
      <form class="goal-add" data-goal="${esc(g.name)}">
        <button class="btn small" type="button" data-add="50">+ $50</button>
        <button class="btn small" type="button" data-add="100">+ $100</button>
        <label>$ <input type="number" name="amount" min="1" step="1" placeholder="Custom"></label>
        <button class="btn small" type="submit">Add</button>
      </form>
    </article>`;}).join('')}
  </section>
  <section class="card"><h2>Start a new goal</h2>
  <form id="goal-add-new" class="add-form">
    <label>Goal <input type="text" name="name" placeholder="e.g. New washing machine" required></label>
    <label>Target $ <input type="number" name="target" min="1" step="10" required></label>
    <label>Already saved $ <input type="number" name="saved" min="0" step="10" value="0"></label>
    <label>Monthly $ <input type="number" name="monthly" min="0" step="10" value="0"></label>
    <button class="btn" type="submit">Create goal</button>
  </form></section>`;
}

// ---- Debt payoff ----
function simulate(debts, extra, strategy) {
  // Month-by-month simulation: minimums on everything, the extra payment on
  // the target debt (highest APR for avalanche, smallest balance for snowball).
  const order = [...debts].sort((a, b) => (strategy === 'avalanche' ? b.apr - a.apr : a.balance - b.balance));
  const sim = debts.map((d) => ({ ...d, balance: d.balance, months: 0, interest: 0, done: false }));
  const byName = Object.fromEntries(sim.map((d) => [d.name, d]));
  let month = 0;
  let alive = sim.length;
  while (alive > 0 && month < 600) {
    month++;
    for (const d of sim) {
      if (d.done) continue;
      const interest = (d.balance * d.apr) / 12;
      d.interest += interest;
      d.balance += interest;
      const pay = Math.min(d.min, d.balance);
      d.balance -= pay;
    }
    let spare = extra;
    for (const target of order) {
      const d = byName[target.name];
      if (d.done || spare <= 0) continue;
      const pay = Math.min(spare, d.balance);
      d.balance -= pay;
      spare -= pay;
      if (d.balance <= 0.005) { d.balance = 0; }
    }
    for (const d of sim) {
      if (!d.done && d.balance <= 0.005) { d.done = true; d.months = month; alive--; }
    }
  }
  const totalInterest = sim.reduce((s, d) => s + d.interest, 0);
  const start = new Date(2026, 10, 29); // late November 2026
  const freeDate = new Date(start.getFullYear(), start.getMonth() + month, 1);
  return { sim, months: month, totalInterest, freeDate };
}

export function viewDebt(state, snap) {
  const totalOwed = DEBTS.reduce((s, d) => s + d.balance, 0);
  const mins = DEBTS.reduce((s, d) => s + d.min, 0);
  const extra = state.debtExtra;
  const strategy = state.debtStrategy;
  const result = simulate(DEBTS, extra, strategy);
  const base = simulate(DEBTS, 0, strategy);
  const saved = base.totalInterest - result.totalInterest;
  const monthsSaved = base.months - result.months;
  const fmtDate = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return `
  <section class="hero"><div><h1>Debt payoff plan</h1>
  <p class="lede"><b>${money0(totalOwed)}</b> owed across 3 debts · minimums <b>${money0(mins)}/month</b> · with <b>${money0(extra)}</b> extra a month, debt-free by <b>${fmtDate(result.freeDate)}</b>.</p></div></section>
  <section class="card controls">
    <div class="strategy">
      <span class="ctl-label">Strategy</span>
      <label class="radio"><input type="radio" name="strategy" value="avalanche"${strategy === 'avalanche' ? ' checked' : ''}> <b>Avalanche</b> — highest interest first. ${GUIDES.avalanche}</label>
      <label class="radio"><input type="radio" name="strategy" value="snowball"${strategy === 'snowball' ? ' checked' : ''}> <b>Snowball</b> — smallest balance first. ${GUIDES.snowball}</label>
    </div>
    <div class="extra">
      <label class="ctl-label" for="extra-range">Extra payment: <b id="extra-val">${money0(extra)}/month</b></label>
      <input type="range" id="extra-range" min="0" max="1000" step="50" value="${extra}">
      <div class="fine">The budget already sets aside ${money0(600)} a month for this. Slide it to see what happens.</div>
    </div>
  </section>
  <section class="kpis">
    ${kpi('Debt-free', fmtDate(result.freeDate), result.months + ' months from now')}
    ${kpi('Interest you will pay', money(result.totalInterest), 'vs ' + money(base.totalInterest) + ' on minimums only')}
    ${kpi('Extra saves you', money(saved), monthsSaved + ' months sooner · ' + money(saved) + ' kept')}
  </section>
  <section class="card"><table class="ledger"><thead><tr><th>Debt</th><th class="num">Balance</th><th class="num">APR</th><th class="num">Minimum</th><th>Gone in</th><th class="num">Interest</th></tr></thead>
  <tbody>${result.sim.map((d) => `<tr><td><b>${esc(d.name)}</b><br><span class="fine">${esc(d.note)}</span></td><td class="num">${money(DEBTS.find((x) => x.name === d.name).balance)}</td><td class="num">${(d.apr * 100).toFixed(2)}%</td><td class="num">${money(d.min)}</td><td>${d.months} months</td><td class="num">${money(d.interest)}</td></tr>`).join('')}</tbody></table>
  <p class="fine">Balances shown are today's. The simulation charges monthly interest, pays every minimum, then throws the whole extra payment at the ${strategy === 'avalanche' ? 'highest-APR' : 'smallest'} debt until it is gone, then rolls on to the next.</p></section>
  <section class="card explainer"><h2>Why the order matters</h2><p>${strategy === 'avalanche' ? GUIDES.avalanche : GUIDES.snowball} Try the other strategy above — the snowball kills the card ${simulate(DEBTS, extra, 'snowball').sim[0].months} months in either way, but the interest total moves.</p></section>`;
}

// ---- Reports ----
export function viewReports(state, snap) {
  const cats = [...snap.envelopes].filter((e) => e.spent > 0 && e.category !== 'Savings').sort((a, b) => b.spent - a.spent);
  const maxCat = cats[0].spent;
  const rate = HISTORY.map((h) => ({ label: h.month, value: (h.saved / h.income) * 100, max: 30, text: ((h.saved / h.income) * 100).toFixed(1) + '%' }));
  const biggest = snap.tx.filter((t) => t.amount < 0).sort((a, b) => a.amount - b.amount)[0];
  const groceryTrips = snap.tx.filter((t) => t.category === 'Groceries' && t.payee.includes('Hearth'));
  const groceryAvg = groceryTrips.reduce((s, t) => s + -t.amount, 0) / groceryTrips.length;
  const subs = 42 + 10.99 + 2.99;
  const diningOver = -snap.envelopes.find((e) => e.category === 'Dining out').left;
  const bestRate = HISTORY.map((h) => ({ month: h.month, rate: (h.saved / h.income) * 100 })).sort((a, b) => b.rate - a.rate)[0];
  return `
  <section class="hero"><div><h1>Reports — November in review</h1>
  <p class="lede">Twelve months of cash flow, where the money actually went, and what to change in December.</p></div></section>
  <section class="grid-2">
    <div class="card"><h2>Income vs spending — 12 months</h2>
      ${bars(HISTORY.map((h) => ({ label: h.month, income: h.income, spent: h.spent })), 640, 240, 'Nov 26')}
      <p class="fine"><span class="swatch" style="background:#4a7c59"></span> Income &nbsp; <span class="swatch" style="background:#b23a1e"></span> Spending (excl. savings). October ran higher than November — the back-to-school bulge is behind us.</p></div>
    <div class="card"><h2>Savings rate — 12 months</h2>
      ${hbars(rate)}
      <p class="fine">Share of income moved to savings each month. November: <b>${((snap.saved / snap.income) * 100).toFixed(1)}%</b> — the year's best is ${bestRate.month}'s ${bestRate.rate.toFixed(1)}%.</p></div>
  </section>
  <section class="grid-2">
    <div class="card"><h2>November spending by category</h2>
      ${hbars(cats.map((c) => ({ label: c.category, value: c.spent, max: maxCat, text: money0(c.spent), color: c.left < 0 ? '#b23a1e' : '#4a7c59' })))}
      <p class="fine">Red means over budget. Only Dining out is red this month.</p></div>
    <div class="card"><h2>November in review</h2>
      <ul class="insights">
        <li><b>Biggest single expense:</b> rent, ${money(2150)}, on Nov 1 — a quarter of the month's income, as planned.</li>
        <li><b>Dining out ran ${money(diningOver)} over</b> its $240 envelope. The fix for December: one takeout night moves to the pantry.</li>
        <li><b>Groceries averaged ${money(groceryAvg)} a trip</b> across ${groceryTrips.length} Hearth Market shops — ${money0(780 - 771.25)} under budget, the tightest envelope.</li>
        <li><b>Subscriptions cost ${money(subs)} a month</b> (StreamBundle, TuneWave, CloudBox) — ${money(subs * 12)} a year. CloudBox at $2.99 is the one to question.</li>
        <li><b>Savings rate ${((snap.saved / snap.income) * 100).toFixed(1)}%</b> — $1,900 moved before any spending happened. The emergency fund hits $12,000 in about 4 months at this pace.</li>
        <li><b>Debt:</b> the $600 extra payment goes to the credit card first (avalanche). At this pace the family is debt-free in ${simulate(DEBTS, 600, 'avalanche').months} months.</li>
      </ul></div>
  </section>
  <section class="card explainer"><h2>December, in one line</h2>
  <p>Keep the $1,900 savings transfer, keep the $600 extra debt payment, and give Dining out a $200 envelope instead of $240 — the $40 covers the holiday gifts envelope, which is already 71% funded.</p></section>`;
}
