# kitchen-table-budget

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/GlaryMa/kitchen-table-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/GlaryMa/kitchen-table-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**The Kitchen Table** — a working household budget site for the Alvarez family (Maya, teacher; Jordan, nurse; Leo, 9; Mia, 6 — Austin, Texas). Zero-based envelopes, a real 67-line November ledger, bills, savings goals, a debt payoff simulator (avalanche vs snowball), and monthly reports — all computed from one ledger, all working offline on desktop and phone.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `app/index.html` directly in a browser. No build step, no network requests, no accounts.

## What's inside

- **Dashboard** — November at a glance: income, spending, savings rate, where the money went, 12-month cash flow, bills still due, goals, latest spending.
- **Budget** — 15 zero-based envelopes for November ($8,400 in, $8,400 assigned). Adjust any envelope; the totals update everywhere.
- **Transactions** — the full ledger (67 lines in November, plus October and September). Filter, search, sort, add your own.
- **Bills** — 16 regular bills, $3,634.53 a month, with due dates, autopay flags, and mark-paid buttons.
- **Goals** — emergency fund, vacation, next car, holiday gifts, with add-money controls.
- **Debt payoff** — $16,490 across 3 debts; avalanche vs snowball, an extra-payment slider, and a month-by-month payoff simulation.
- **Reports** — 12-month income vs spending, savings-rate trend, and a plain-language November review.

Edits (added transactions, adjusted envelopes, paid bills, goal contributions) are saved on the device only, in localStorage.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
