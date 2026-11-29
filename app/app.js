// The Kitchen Table — router, state and wiring. No framework: hash routes,
// one state object, saved to localStorage so the family's edits survive a
// reload. Everything the site shows is computed from data.js + this state.
import { HOUSEHOLD, MONTHS, BILLS } from './data.js';
import { snapshot, viewDashboard, viewBudget, viewTransactions, viewBills, viewGoals, viewDebt, viewReports, MONTH_KEYS } from './views.js';

const STORE_KEY = 'kitchen-table-v1';

const ROUTES = [
  { hash: '#/', label: 'Dashboard', view: viewDashboard },
  { hash: '#/budget', label: 'Budget', view: viewBudget },
  { hash: '#/transactions', label: 'Transactions', view: viewTransactions },
  { hash: '#/bills', label: 'Bills', view: viewBills },
  { hash: '#/goals', label: 'Goals', view: viewGoals },
  { hash: '#/debt', label: 'Debt payoff', view: viewDebt },
  { hash: '#/reports', label: 'Reports', view: viewReports },
];

function loadState() {
  const fresh = {
    month: HOUSEHOLD.month,
    txFilter: { category: 'All', q: '' },
    txSort: 'date',
    billFilter: 'all',
    debtStrategy: 'avalanche',
    debtExtra: 600,
    addedTx: [],
    addedBills: [],
    addedGoals: [],
    budgetEdits: {},
    billsPaid: {},
    goalAdds: {},
  };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw);
    return { ...fresh, ...saved, txFilter: { ...fresh.txFilter, ...(saved.txFilter || {}) } };
  } catch {
    return fresh;
  }
}

const state = loadState();

function saveState() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // Private mode or a host that blocks storage: the site still works,
    // edits just do not survive a reload.
  }
}

// Bills and goals can grow with the household's own additions.
function allBills() {
  return [...BILLS, ...state.addedBills];
}

function render() {
  const hash = location.hash || '#/';
  const route = ROUTES.find((r) => hash === r.hash || hash.startsWith(r.hash + '/')) || ROUTES[0];
  const snap = snapshot({ ...state, bills: allBills() });
  // Goals added by the household join the snapshot's goal list.
  snap.goals = [...snap.goals, ...state.addedGoals.map((g) => ({ ...g, saved: g.saved + (state.goalAdds[g.name] || 0) }))];
  document.querySelectorAll('nav a').forEach((a) => {
    a.classList.toggle('active', a.getAttribute('href') === route.hash);
    if (a.getAttribute('href') === route.hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  const view = document.getElementById('view');
  view.innerHTML = route.view(state, snap);
  document.title = `${route.label} · The Kitchen Table — Household Budget`;
  wire(view, snap);
  window.scrollTo(0, 0);
}

function wire(view, snap) {
  // Month switcher (dashboard, budget, ledger).
  view.querySelectorAll('[data-month]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.month = btn.dataset.month;
      state.txFilter = { category: 'All', q: '' };
      saveState();
      render();
    });
  });

  // Budget: adjust an envelope, or reset the month to the plan.
  view.querySelectorAll('form.adjust').forEach((form) => {
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const cat = form.dataset.category;
      const val = Number(new FormData(form).get('budgeted'));
      if (!Number.isFinite(val) || val < 0) return;
      state.budgetEdits[state.month] = { ...(state.budgetEdits[state.month] || {}), [cat]: Math.round(val) };
      saveState();
      render();
    });
  });
  const reset = view.querySelector('#reset-budget');
  if (reset) reset.addEventListener('click', () => {
    delete state.budgetEdits[state.month];
    saveState();
    render();
  });

  // Ledger: filter + sort.
  const filterForm = view.querySelector('#tx-filter');
  if (filterForm) filterForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(filterForm);
    state.txFilter = { category: fd.get('category'), q: String(fd.get('q') || '').trim() };
    state.txSort = fd.get('sort');
    saveState();
    render();
  });

  // Ledger: add a transaction.
  const addForm = view.querySelector('#tx-add');
  if (addForm) addForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(addForm);
    const amount = Number(fd.get('amount'));
    if (!Number.isFinite(amount) || amount <= 0) return;
    const month = String(fd.get('date')).slice(0, 7);
    state.addedTx.push([
      String(fd.get('date')),
      String(fd.get('payee')).trim(),
      String(fd.get('category')),
      fd.get('kind') === 'income' ? amount : -amount,
    ]);
    // A line dated in another of the three months shows up there.
    if (MONTH_KEYS.includes(month)) state.month = month;
    saveState();
    render();
  });

  // Bills: filter chips, mark paid / undo, add a bill.
  view.querySelectorAll('[data-bill-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.billFilter = btn.dataset.billFilter;
      saveState();
      render();
    });
  });
  view.querySelectorAll('[data-pay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.billsPaid[btn.dataset.pay] = 'Nov 29';
      saveState();
      render();
    });
  });
  view.querySelectorAll('[data-unpay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.billsPaid[btn.dataset.unpay] = false;
      saveState();
      render();
    });
  });
  const billForm = view.querySelector('#bill-add');
  if (billForm) billForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(billForm);
    state.addedBills.push({
      name: String(fd.get('name')).trim(),
      amount: Number(fd.get('amount')),
      due: Number(fd.get('due')),
      category: String(fd.get('category')),
      autopay: fd.get('autopay') === 'on',
      paid: null,
    });
    saveState();
    render();
  });

  // Goals: quick-add buttons, custom add, new goal.
  view.querySelectorAll('form.goal-add').forEach((form) => {
    const goal = form.dataset.goal;
    form.querySelectorAll('[data-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.goalAdds[goal] = (state.goalAdds[goal] || 0) + Number(btn.dataset.add);
        saveState();
        render();
      });
    });
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const val = Number(new FormData(form).get('amount'));
      if (!Number.isFinite(val) || val <= 0) return;
      state.goalAdds[goal] = (state.goalAdds[goal] || 0) + val;
      saveState();
      render();
    });
  });
  const goalForm = view.querySelector('#goal-add-new');
  if (goalForm) goalForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(goalForm);
    state.addedGoals.push({
      name: String(fd.get('name')).trim(),
      target: Number(fd.get('target')),
      saved: Number(fd.get('saved')) || 0,
      monthly: Number(fd.get('monthly')) || 0,
      note: 'Started today.',
    });
    saveState();
    render();
  });

  // Debt: strategy radios + extra-payment slider.
  view.querySelectorAll('input[name="strategy"]').forEach((radio) => {
    radio.addEventListener('change', () => {
      state.debtStrategy = radio.value;
      saveState();
      render();
    });
  });
  const range = view.querySelector('#extra-range');
  if (range) range.addEventListener('input', () => {
    state.debtExtra = Number(range.value);
    const label = view.querySelector('#extra-val');
    if (label) label.textContent = '$' + Number(range.value).toLocaleString('en-US') + '/month';
    saveState();
  });
  if (range) range.addEventListener('change', () => render());
}

window.addEventListener('hashchange', render);
render();
