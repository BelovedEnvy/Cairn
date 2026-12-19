# Cairn

Cairn is a patient-owned health wallet with a public price comparison tool. Add product behavior only when requested.

## Code quality and naming

- Use strict TypeScript and keep App Router components on the server by default. Use client components for browser APIs and interaction.
- Write complete, readable changes. Validate trust boundaries, handle failure paths, and keep repeated or concurrent writes consistent. Reuse an existing primitive when it fits. Add focused regression coverage for changes to authorization or other critical behavior.
- Keep changes as small as correctness allows. Remove unused code and redundant copy within scope. Prefer existing platform and project primitives over new dependencies or abstractions.
- Use kebab-case filenames, PascalCase React components, camelCase TypeScript values and functions, and snake_case SQL identifiers. Use domain terms such as wallet record and record owner.
- Keep route entry points in `app/`, shared UI in `components/ui/`, and feature code in its matching `components/` and `lib/` directory.
- Run `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` before handing off changes.

## Supabase and patient data

- Enable RLS on every exposed table and scope grants and policies to the smallest required roles and operations. Test owner access, cross-account denial, and anonymous denial.
- Use the request-scoped Supabase SSR client and verified claims for protected server work. Keep authorization at the data boundary and use private, non-cacheable responses for patient data.
- Use a publishable or legacy anon key for the browser and user-scoped server client. Never put a service-role key or secret key in client code, `NEXT_PUBLIC_*` variables, committed files, or logs.
- Use parameterized queries, typed Supabase query builders, or RPC arguments. Never interpolate user input into SQL.
- Keep record files in private Storage under the authenticated user's UUID. Use opaque object names. Serve shared originals through authenticated downloads that check consent on each request. Keep sensitive data out of URLs, logs, analytics, test fixtures, and Graphify corpora.
- Make schema changes through versioned migrations. Handle Storage cleanup explicitly for account and record deletion.
- Treat new uploads as pending until a server check verifies the stored file signature, size, and fingerprint. Remove originals through the Storage API before hard deletion of record or account rows. Keep the maintenance key on the server.

## Design system

- Use semantic colors from `styles/tokens.css`. Write every authored color in OKLCH or reference a token. HSL, hex, and RGB literals are prohibited in authored UI. Use `oklch(... / 0.12)` for standard borders. Use the separate ring token to make keyboard focus visible.
- Use the blue-tinted slate neutral ramp and one muted pine accent. Keep the accent hue at 157 across shades and lower its chroma in dark mode. Light is the baseline. Dark surfaces get progressively lighter from background to card to popover.
- Use the 4px spacing rhythm. For nested surfaces, use `max(4px, outer radius − inset)`. Base the inner radius on the actual inset.
- Balance heading lines with `text-wrap: balance`. Use Geist for the interface, `tabular-nums` for figures, and JetBrains Mono only on identifiers, figures, and latency via `data-value-kind`.
- Use Lucide with the shared 1.5 stroke and 20px box from `lib/design/icon.ts`. Hide decorative icons from assistive technology. Give icon-only controls accessible names.
- Use plain sentence-case copy. Omit eyebrow labels, badges, redundant labels, emoji, saturated gradients, glows, and hover effects that track or spotlight the cursor. Keep state feedback purposeful, keyboard accessible, and compatible with reduced-motion preferences.
- Install Bklit items through the verified shadcn registry. Review imported styles and dependencies against these rules before use.
- The UI review guidance draws on UNSLOP by Damir Sokolovsky. [UNSLOP](https://heydamir.design/unslop)

## Clinical assistance

- AI never decides. It may organize or summarize source material and prepare drafts for review. Preserve provenance and make uncertainty visible.
- Require an accountable human to confirm any consequential output before it changes a record, is communicated as clinical guidance, or triggers an action. A qualified clinician confirms clinical judgments.
- Never delegate diagnosis, triage, treatment decisions, or orders to a model. Store model drafts separately from confirmed records.
- Keep structured lab values owner-only, including when the original report is shared. Require review of extracted values and validate lab input server-side. Briefings compare confirmed values only with the range recorded from the report. Leave missing limits unclassified, keep critical alerts with the lab or clinician, and keep report data out of model calls.
- Use verifiable medicine references. Identify missing information and unverified prescription status. Keep reference copy descriptive and leave treatment decisions to clinicians.
- Keep pricing separate from the wallet and clinical decisions. Use sourced, dated observations. A formulation match supports a price comparison. Product-specific equivalence requires evidence.
- Keep inconsistency flagging and triage simulations on fictional data. The authenticated timeline displays source records. The simulations have no connection to patient data, orders, or queue priority.

## Module map

| Module | Entry points | Implementation and data |
| --- | --- | --- |
| Foundation and auth | `/`, `/sign-in`, `/sign-up`, `proxy.ts` | `app/layout.tsx`, `components/auth/`, `lib/auth/`, `lib/supabase/`, `lib/design/`, `components/ui/`, and `styles/`. Supabase Auth controls sign-up throttling and email confirmation. Proxy refreshes auth cookies. Protected pages and actions verify the session and rely on RLS. |
| Health Wallet | `/wallet`, `/wallet/add`, `/wallet/[id]`, `/wallet/[id]/original`, `/wallet/shared` | `components/wallet/`, `lib/wallet/`, `wallet_records`, `wallet_consents`, owner-only `wallet_lab_results`, and private `cairn-records` Storage. PDF and OCR processing run in the browser. |
| Price Engine | `/prices` | `components/pricing/` and `lib/pricing/`. The server searches the read-only Supabase catalog or bundled dated fallback. Quote amounts stay in the browser. |
| Inconsistency Flagging | `/wallet/clinical`, `/clinical-demo` | The private timeline uses owner-scoped wallet metadata. `components/clinical/sample-review.tsx` and `lib/clinical/review.ts` produce a source-linked checklist for fictional notes. |
| Triage | `/triage` | `components/clinical/triage-workbench.tsx` and `lib/clinical/esi.ts`. The server validates structured manual inputs. Complaint text and review state stay in the page. |

Schema changes live in `supabase/migrations/`. Deployment settings and environment variable names are documented in `README.md`.

For a production database release, identify the exact target and dry-run its pending migrations. Verify the migration history, RLS, private wallet bucket, and existing data counts before and after applying them. The wallet lifecycle migration replaces the old upload function, so an older application deployment cannot finalize uploads against the updated schema. Record the deployed revision and verification scope in the README.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
