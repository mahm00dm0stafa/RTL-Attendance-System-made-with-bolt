# Project memory

## Product intent & audience

- Arabic RTL attendance system for tutoring centers: QR/barcode-based check-in/out.
- Users: admins and teachers (role-based access); students represented via printable QR/barcode cards.
- Core flows: QR card & barcode printing, live session scanning (camera + hardware-scanner text input), automated-ish WhatsApp absent notifications, reports.
- Stack: React + Vite + TypeScript + Tailwind, Supabase backend.

## Brand personality & voice

- Arabic-first, production-quality product UI; `dir="rtl"` layout assumptions throughout.
- UI copy, dates, and validation messages in Arabic (e.g. "يرجى إدخال البريد الإلكتروني" instead of browser-native English popups).
- Dates display as dd/mm/yyyy everywhere in the UI; absent notifications use full Arabic date + time formatting.

## Visual design & UX direction

- lucide-react icons, Tailwind utility styling (no extra UI/icon libraries unless requested); global aesthetic guidance is authoritative in `.bolt/prompt`.
- RTL-specific UX: mirrored layouts, Arabic typography, right-aligned content patterns.
- QR card printing: 6 cards per A4 (3 rows × 2 columns) — on-screen layout matches the printed grid; page break after every sixth card; long names clamp to two lines on printed cards; on-screen label matches print layout.
- Barcode cards: Code128 barcode with digits underneath; bulk "طباعة الباركود" page prints all student barcodes several per row on A4 with name under each.
- Mobile: scan-page stat cards must fit 390px; content area reserves bottom padding so the "Made in Bolt" badge cannot cover bottom-nav items or block taps.

## Decisions, constraints & rationale

- Modules imported via `@/` alias (`src/`); hook-order rule: all React hooks must run before conditional early returns (previously crashed the scan page).
- Supabase auth/roles (admin, teacher); RLS assumed to enforce access. Admin-only actions are gated both in UI (e.g. session delete button) and by DB policy — DELETE on sessions requires `is_admin()`; no other policies may change.
- DB hardening: role-enforcement triggers and internal helper functions revoked from external API execution. Teacher creation goes through a server function callable only by admins (not direct signup).
- Signup is removed entirely: login screen is sign-in only (password reset retained); no self-registration paths.
- Sessions have lifecycle states; closed sessions redirect to attendance summary instead of scanning. Camera stream must be cleaned up before navigation.
- Scan page supports a hardware-scanner input ("أو امسح بالجهاز", placeholder "امسح الكود هنا", autofocused); Enter path reuses the camera attendance logic/messages, then clears and refocuses.
- Students have a unique short code (6 digits) used for barcodes and lookup by code.
- WhatsApp: button opens `https://wa.me/<number>?text=<encoded>` in a new tab; phone normalization: strip spaces/dashes/parentheses, leading 0 → 20, keep if starts with 20 or +; missing number → copy behaviour + Arabic message. Never send automatically.
- Reports: group filter applies to both per-group and per-student tables. CSV export: period header line ("الفترة: من... إلى..."), UTF-8 BOM; date column lists each session's actual date, not the whole range.
- Teacher dropdown: "name (email)", exclude nameless/disabled accounts, deduplicate.

## Open questions & assumptions

- WhatsApp sending stays manual via wa.me links (no provider integration).
- RLS assumed to enforce role access; schema not documented in memory.
- Print layouts and the 390px mobile layout were not visually verified in a running preview — needs user confirmation.
- One nameless teacher account exists in live data and is excluded from dropdowns.