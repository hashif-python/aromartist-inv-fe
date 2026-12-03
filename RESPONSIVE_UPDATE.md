# Responsive workspace update

Based on frontend(7).zip. Existing APIs and business logic retained. Shared layout, table, dialog, purchase dropdown and POS styling updated.

Build: yarn install --frozen-lockfile && yarn build. Run yarn dev --host 0.0.0.0 for local device testing.

Validation: CSS parsed successfully. Vite build unavailable in this environment (dependencies not installed). Browser and live API tests pending. Test 320, 390, 768, 1024 and 1440px widths; navigation, purchase order, GRN, bill, payment, product creation, POS, reports and print.

Archive excludes Git metadata, old dist and source backup copies.
