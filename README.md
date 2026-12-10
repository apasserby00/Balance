# Balance

A mobile-first, local-first budget PWA using React, TypeScript, Vite, Tailwind CSS and Motion. No backend, authentication or analytics.

## Run

Use Node.js 20.19+ or 22.12+.

```sh
npm install
npm run dev
npm run build
npm run preview
npm test
```

The production build includes a versioned offline service worker. Serve `dist` at the root of an HTTPS static host, or localhost. Visit once online before using offline. Updates activate after existing app tabs close.

## Budget

Income is weekly and defaults to $3,078.60 AUD. The default categories are Essentials 35%, Savings 25%, Service 20%, Travel 8%, Fun 5%, Emergency 4%, and Planned Expenses 3%.

Tap a bucket to edit its name, percentage or colour, reorder it, or delete it. Allocations must total 100%; incomplete plans show a warning.

Buckets round down into Savings. Savings' final cents move into Essentials. Missing special categories fall back without losing money.

Weekly amounts remain the primary numbers. Settings selects monthly or annual amounts displayed underneath them. Monthly averages project the weekly split over 52 / 12 weeks; annual amounts use 52 weeks. The same rounding rule applies to each view.

Income, categories and the display preference save to IndexedDB on this device. JSON import/export is not available. Clearing site data removes the budget. Simultaneous edits in multiple tabs use the last saved state.

Settings selects weekly (default) or monthly income, and a default income of $3,078.60 AUD. Changing frequency reinterprets the entered number without converting it. Reset beside Settings restores the saved default without changing categories or frequency. Secondary periods use 52 weeks or 12 months per year.
