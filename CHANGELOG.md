# Changelog

All notable changes to Zo Co-browse are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project uses [Semantic Versioning](https://semver.org/).
## [Unreleased]

## [0.3.8.0] — 2026-12-06

### Added

- **Workspace memory control per turn (`memory_mode`).** `/zo/ask` accepts
  `memory_mode: 'enabled' | 'off'`; the extension never sent it. It now rides
  every turn: a 🧠 Memory toggle at the end of the tab-strip row (sticky,
  `storage.sync`), the same switch in Settings → Features, and an inspector
  chip stating which way the turn runs. **Incognito windows always send
  `off`** whatever the setting says — a private window cannot read or write
  workspace memory. Contract source: the published OpenAPI (fetched
  2026-12-06) and `extension/AGENTS.md`; the live turn probe needs an access
  token and is the first QA item on the next round.
- **The model picker follows retirements.** `/models/catalog` publishes
  `deprecation_map` (20+ retired ids today, including every pre-6 OpenAI
  alias). A saved model id that is no longer in `/models/available` is chased
  through the map (5 hops max, cycle-safe) and re-saved, with a one-line
  system note in the chat — instead of an empty select and a turn that fails
  with "Unknown model". Pure half: `extension/lib/models.js`; the new
  `GET_MODEL_CATALOG` message serves the cached public catalog document, so a
  healthy selection costs no extra round-trip and needs no token.
- **Model list without an access token.** A missing or rejected token no
  longer blanks the Default Model select in Settings: the public catalog names
  the same chat models, so the picker falls back to it and says so.

### Changed

- **Model options carry their tier.** `/models/available` now types models
  `free` or `subscribers`; both pickers render `— Free` / `— Premium`, so a
  paid selection is never a surprise.
- **Zo API drift re-pinned** to the 2026-12-06 surface: 19 soft findings
  (MCP `use_integration` + `use_app_google_calendar` added, `edit_file_llm`
  removed, `create_automation`'s `delivery_method` enum narrowed, the catalog
  moved to `value`-keyed choices with reasoning metadata). Nothing the
  extension calls changed shape; `create_automation` is no longer reachable
  from the extension except through a Zo turn.

## [0.3.7.1] — 2026-09-27

### Fixed

- **Narration-led action envelopes now execute (#426, found by the
  debug-conversation workflow on a live user turn).** When Zo narrated its
  tool use in prose and THEN emitted the ```json action envelope, the parser
  dropped every action: a real Jev 2-hop navigation returned a perfect plan
  and executed nothing, leaking the raw JSON into the chat as its answer.
  The parser now scans fenced blocks anywhere in the output (last fence
  first) and accepts the first whose body parses to an actions envelope —
  the surrounding prose rides the reasoning channel instead of masquerading
  as the answer. A fenced block that is not an actions envelope never
  hijacks; unparseable output still degrades to plain text exactly as before.
- **Action turns that do nothing are no longer silent.** When a manual
  action turn finishes with zero executable actions, the turn now carries an
  honest ⚠️ inline warning (rendered and persisted), instead of completing
  looking like success.
- **Raw JSON no longer streams into the chat on narration-led action
  turns.** The streaming suppression now recognizes an opened ```json fence
  carrying the actions key — progressively, as the fence arrives — instead
  of only output that starts with `{`.

## [0.3.7.0] — 2026-09-27

### Added

- **Versioned product skill — the Zo Co-browse skill now ships, installs, and
  updates with the extension (#411, #412; spec PR #410).** The bundled skill
  went multi-file — a lean `SKILL.md` overview + feature catalog with
  `references/protocol.md` (the action protocol, verbatim) and
  `references/features.md` (the full shipped-behavior canon: Modes, bang
  commands, Recipes, handoff boundaries, tab contexts, pickers, diagnostics).
  The install is **proactive**: `chrome.runtime.onInstalled` (install and
  update) syncs all files into `/home/workspace/Skills/zo-cobrowse/` via MCP
  `write_file` with a canary read-back; the lazy first-action-turn check
  remains the fallback (fresh installs before a token is configured). The
  slim action-turn tail names both references; per-file install status rides
  the state record (new Zod contract) and surfaces in the About card and the
  prompt inspector. Result: Zo reads the product canon server-side on demand
  instead of the prompts carrying it — the prompt-budget gate pins no
  per-turn growth for feature knowledge.
- **Read-turn skill pointer (#414), probe-decided.** A live probe answered
  the open question: when a turn mentions the skill, Zo reads it (returned a
  unique per-run probe version string with no pointer); with no mention, Zo
  never consults workspace skills — it answered a feature question
  generically, even suggesting a server-side automation path that contradicts
  the product's human-checkpoint design. Decision: a one-line pointer rides
  read turns (downgraded and natively-plain, stubs included) on a verified
  install only. Probe transcript committed
  (`tests/test-prompts/fixtures/read-turn-awareness-probe.json`); the probe
  restores the workspace's original bytes.
- **persona_id lane — the per-turn `system` section moved server-side
  (#415).** One Zo persona per builtin Mode, each carrying that Mode's exact
  systemPrompt (spike-verified: personas compose with custom inline system
  text, persona first, and survive a rotated conversation id — transcripts
  committed). Hash-named (`zo-cobrowse: <mode> · <hash>`) so adopt-by-name is
  prompt-safe; sync piggybacks a verified skill install, one attempt per
  version per session (pinned on failure). A turn drops the inline system
  section only on a byte-equal verified match with no user persona routing —
  custom Modes, tuned overrides, user-configured routing, drift, or any
  failure ride inline (fail-closed). The inspector mirrors the decision.

### Changed

- **Legacy repo `skill/` companion retired (#413).** The pre-Mode-system
  personas + preset library (never auto-installed, unversioned, partially
  inaccurate) is absorbed into the versioned bundled skill; presets live on
  as the builtin Modes via `presetToMode`. AGENTS.md rows repointed.
- Read turns on a verified install carry the feature-catalog pointer
  (~34 tok; budget gate green).

## [0.3.6.2] — 2026-09-26

### Fixed

- **Diagnostics share transport (v0.3.6.1 follow-up).** dpaste.com rejected
  the upload (HTTP 400 "Missing required field 'content'") because the form
  body went out without an `application/x-www-form-urlencoded` content-type —
  the header is now sent. The dead 0x0.st fallback (uploads disabled, its
  connection hangs) is replaced with paste.debian.net (Debian Pastezone:
  anonymous JSON API, 24-hour expiry, pastes hidden by default). Both hosts
  live-verified; unit tests pin the exact request shapes and headers.

## [0.3.6.1] — 2026-09-26

### Fixed

- **Navigate actions now actually navigate.** The sidepanel's direct NAVIGATE
  path (a `navigate` action outside handoff/recipe flows) has been dead since
  the first commit: the panel sent no `tabId`, the background could not infer
  one (the panel is an extension page — no `sender.tab`), and the rejection
  was swallowed while the panel still rendered Zo's "Navigated…" done text.
  Now the panel sends the capture's source `tabId`, the background falls back
  to the active non-extension tab when it is absent (mirroring
  `getActiveTabContext`), and a failed navigation renders a persisted error
  line instead of the done-response lie. Regression-tested end-to-end
  (`e2e/03-actions.spec.ts`).

### Added

- **User-triggered diagnostics sharing (Settings → Features → Debug).** Next
  to 📋 Copy diagnostics there is now 🔗 Share diagnostics (24h link): one
  click composes the anonymous, metadata-only bundle and uploads it to
  dpaste.com (fallback 0x0.st) with a 24-hour auto-expiry and copies the
  link. Nothing is sent unless you click; hosts need no account/auth. The
  bundle (`lib/debug-share.js`) is built only from the #67 debug ring plus an
  explicit settings allowlist — page text, prompts, tokens, browsed URLs
  (reduced to origin+path wherever they can appear), conversation ids, and
  identifying config (model ids, workspace origins, secrets) are never
  included, with a second scrub pass over free-form strings as defense in
  depth. The share attempt itself is recorded in the ring by shape only
  (host + byte size), never the returned URL, so one share can't de-anonymize
  the next.
- **Observability: navigation and Jev now leave evidence.** The debug ring
  (Settings → Features → Debug mode) records every NAVIGATE outcome (target
  tab, ok/error, duration), each Jev hook invocation (`pick` / `resolve-pick`
  / `done-gate` — served or refused, confidence, latency), and diagnostics
  shares. When Jev rescues a click you still see the ⚡ provenance on the
  action card; with debug mode on you can now also see it in the exported
  timeline.
- **Accessibility round 2 (bash).** Audit + fixes over the lanes round 1
  didn't cover and the new surfaces — ledger round 2 in
  `docs/qa/accessibility-review.md` (#13–#18, all fixed in-round):
  - **Write-assist shadow-DOM focus rings (#13, P2)** — the page's amber
    `:focus-visible` ring can't cross the shadow boundary, and only the
    instruction field carried its own; every widget control (Close ✕,
    Enhance/Accept/Cancel/Retry, follow-up chips) now shows a per-theme
    ring (`--wa-focus`, ≥3:1 in light and dark), proven by a shadow-root
    focus probe in the e2e suite.
  - **Streaming state is no longer color-only (#14, P2)** — a backgrounded
    chat that is still generating now says "— generating…" in the tab's
    accessible name; the pulsing dot and 📌 pin are `aria-hidden`.
  - History-card glyph buttons (✎ ⬇ ⧉ ↗ ✕) and the inline rename input got
    explicit accessible names instead of title/placeholder fallbacks (#15/#16),
    the per-turn context-tier chip announces its decision + reason (#17),
    and `.btn-sm` is floored to the 24px hit-target in both stylesheets (#18).
  - Checked-passing (documented, no action): diagnostics-share semantics,
    error-card announcements, `<mark>` highlight contrast (13.96:1 / 7.74:1),
    forced-colors degradation.

## [0.3.6.0] — 2026-09-25

### Accessibility — review round 1 + the #244 usability walkthrough (#392/#393, PRs #394–#400; spec PR #391)

Second slate under the standing review cadence: the first accessibility lane, plus
the usability walkthrough waived at v0.3.0.0 finally run.

- **Keyboard: everything operable (#394).** History cards and the chat-tab ✕ were
  mouse-only (clickable div/span); the primary Save button's text sat at 2.03:1 on
  its gradient. All fixed — real buttons, ≥24px targets, hover-reveals now also
  reveal on keyboard focus, dark text on the gradient (8.74:1).
- **Focus management everywhere (#395).** Theme popover, Create-Mode overlay,
  recipe library dialog, history view and the write-assist popover now move focus
  in on open, close on Esc, and restore focus on close — including preserving
  keyboard focus across the write-assist streaming re-renders.
- **Real semantics + announcements (#396).** Options sections are a real
  tablist/tab/tabpanel with arrow keys; the save toast and inline statuses are
  `role=status` (saves/errors announce); secret Show/Hide buttons are unambiguous
  with pressed state; form fields carry accessible names; the i18n census now
  counts aria-label strings (42 pinned).
- **Motion + contrast (#397).** `prefers-reduced-motion` honored (five infinite
  animations, ~30 transitions and 11 smooth scrolls gated); `--text-faint` lifted
  to ≥4.5:1 in all five themes; light/sepia status colors, widget note and icon
  borders recomputed and passing. Computed before→after ratios in the PR.
- **The #244 walkthrough ran (#393/#399).** Log: `docs/qa/usability-walkthrough-0.3.6.md`.
  Headline catch: Playwright `selectOption` on the panel's shimmed selects kills
  new-headless Chromium (test-env bug, A/B-verified on v0.3.5.0 + dev; the product
  path verified healthy — `setPanelMode()` harness helper added). Also fixed en
  route: the prompts-editor save silently blocked by native validation (#398).
- Living records: `docs/qa/accessibility-review.md` (round 1, ledger #1–#12) joins
  the threat model and security review as a per-release doc.

Tests: 1531 unit/integration across 65 files (0 fail); findings queue empty;
prompt evals 24/24 (no Mode-prompt changes).

## [0.3.5.0] — 2026-09-25

### Security — review round 2 + threat model (#383/#384, PRs #385–#388; spec PR #382)

Owner-called security lane over everything shipped since the round-1 audit's
0.3.0 surface: Recipes workspace write-back, compose + recorder, the 0.3.3 UX
bash, and Jev + settings rationalization.

- **The recorder and capture now share ONE sensitive-field rule (#385, P2).**
  The recipe recorder's suppression test read only name/id/placeholder/
  aria-label — a field visibly labeled "Credit card number" with neutral
  machine attributes emitted its typed value into the recording, where it
  became a replayed param default persisted to disk. A shared `fieldSurface()`
  (adds label[for] question text, aria-labelledby, title, autocomplete) now
  feeds both capture and the recorder, and the regex gained cc-exp, csc,
  security-code, expiry-year/month/date, routing, IBAN and sort-code patterns.
- **Healed recipes stay parameterized (#386, P3).** A mid-run heal used to
  cache the run's substituted copy — your real typed values baked in as
  literals — into the local library under an unreachable id key. Healed cues
  now patch the library's own entry, and legacy phantom rows are pruned.
- **URL query strings no longer export (#386, P3).** SKILL.md export rendered
  recorded navigate/waitFor URLs verbatim; a token-in-query could ride the
  documentation bundle. The export table now masks everything after `?`
  (workspace JSON keeps the full URL: confirm-gated, validated).
- **Nit bundle (#387).** Jev's state key-strip widened to the formfill
  sensitive set; the handoff park log no longer stores a refused fill's
  proposed value; `__proto__`-class names are refused as library keys; the
  generate-fill reply schema stops showing the model a `default` field; the
  security sink inventory scans `extension/lib/` (the Jev transport lives
  there).
- **Jev egress + workspace write-back audited clean.** Key header-only at both
  transports, state fixed-shape and label-only; all 7 recipe MCP call sites
  path-confined, overwrite probe-then-confirm held, no-model-authored-value
  backstops effective. Verdicts with file:line evidence:
  `docs/qa/security-review.md` § Round 2.
- **New living threat model (#384).** `docs/qa/threat-model.md` — the vector
  class (page text reaches the model by design; the question is what a
  successful injection can DO), per-surface containment maps, residual
  accepted risks, updated every release. PRIVACY.md stops claiming "no
  third-party services" and documents the opt-in Jev processor.
- **Standing review cadence (owner rule):** security/accessibility/UX lanes
  run every few feature releases on the frozen surface — next due:
  accessibility round 1 + UX #244 closure, before 0.9.0.
- Chore: zo-drift baselines re-pinned (#265).

Tests: 1531 unit/integration across 65 files (0 fail); findings queue empty;
prompt evals 24/24 (no Mode-prompt changes).

## [0.3.4.3] — 2026-09-22

### Fixed — !handoff bug bash (#368–#372, PRs #373–#377)

Second owner-directed 0.3.4 stabilization round: a bug bash over the Lane E delegate loop — start, priming, chaining, parks, resume, badge/notification surfaces. Evidence harness: `tests/test-prompts/probe-handoff-bash.ts` (+ a new standalone-process sweep test).

- **Prose-only turns no longer strand the run (#368, PR #373).** A handoff turn whose reply carried zero actions (clarifying question, login wall, envelope drift) never reached `handoffAfterExecute` — the run stayed `running` forever with a stuck ▶ badge and no notification. The stream finish now blocks the run with the prose as the reason (▶ Resume re-issues a continuation); the priming→running flip is awaited during turn registration (the old fire-and-forget raced fast streams).
- **Resumed runs re-prime with full context (#369, PR #374).** ▶ Resume and compose park-resolve went through the plain send: an unchanged page hash hit the follow-up dedup (tier 0) and the DOM cap wasn't bypassed — the #351 crawl on the resume path. Resumed sends now force-attach (own footer-chip reason, inspector mirrored).
- **One live run per chat (#370, PR #375).** A second `!handoff` in the same chat refused (compose's guard, mirrored) instead of pinning two runs to one tab and stranding the older one.
- **No Jev click machinery on readonly runs (#371, PR #376).** The pick-vocabulary block rode every readonly turn (contradicting the run's own "never click or fill"), and the executor resolved pick-annotated clicks — a live Jev round-trip — before the boundary parked them. Suppressed run-scoped; compose keeps it.
- **Orphan sweep clears the ▶ badge (#372, PR #377).** A paused-by-restart run left a stale live marker; the sweep now updates the badge.

Tests: 1526 unit/integration across 65 files; all five issues closed with evidence; milestone `0.3.4.3` drained.

## [0.3.4.2] — 2026-09-22

### Fixed — prompt-efficiency bug bash (#355–#358, PRs #359–#362)

Owner-directed bash over every prompt the extension sends to `/zo/ask`, across all scenarios (mode × tier × tail state × pull/write-assist/one-shot assemblers). Evidence harness: `tests/test-prompts/probe-bloat-0342.ts` (29 rendered scenarios, per-section token sizes).

- **Jev-Assisted block gated on the post-downgrade decision (#355, PR #359).** The pick-vocabulary block keyed on the Mode's static `expectJson` flag instead of `wantJson`, so every read-intent query typed into Co-browse carried a dead 148-token action block on a plain-markdown turn. Read modes were already exempt; the cobrowse downgrade path now is too.
- **Visual mode drops the tier-2 selector lists (#356, PR #360).** A read-only screenshot mode can never act, yet attached ~1.3k tokens of Elements/Forms per turn. New `domSections` Mode knob (default true; visual false) omits them; the 📷 Image-toggle in Co-browse still sends DOM with pixels.
- **Jev-Assisted block tightened 148→123 tokens (#357, PR #361).** Redundancy cut (preamble, restated judgment rule, duplicated no-fills list); every guardrail (only-when-unconfident, Ask WHICH, cannot fill/navigate/write, parks for user) is now test-pinned so future edits can't silently drop one.
- **One-shot workspace-write prompt deduped (#358, PR #362).** Three hand-inlined copies (save-page, save-conversation, protocol-skill fallback) collapsed into `buildWorkspaceWritePrompt()` in `lib/zo-prompts.js`; byte-identical wire output, with an anti-drift test forbidding inline copies from returning.

Evals: `visual-describe` cache refreshed live post-#356 (PR #363); offline suite 24/24.

## [0.3.4.1] — 2026-09-22

### Fixed — compose creator stabilization 1 (#351, PR #352)

Diagnosed from a real `!recipe compose file an RTI` run (4.3-minute turn at tier 0): the sticky DOM toggle capped the compose priming turn to a URL-only pointer, Zo drove blind — fetching pages itself, reading the protocol skill via `read_file` (came back polluted with workspace index content), and reconstructing the action grammar from repo scrapes. The compose bang also double-added the user bubble.

- **Run-priming turns bypass the sticky DOM cap** — compose and handoff priming sends attach the Mode's full context regardless of the toggle; the prompt inspector mirrors it (preview parity). Manual chats keep the cap — token discipline stays the user's call.
- **Compose turns keep the FULL action tail** (`noSlimTail`) — no slim "go read the skill" pointer, so a polluted/failed workspace read mid-compose can't happen; the grammar rides in-prompt. Panel preview mirrors.
- **Single user bubble** for the compose bang (the standard send path already renders it).
- **Compose continuations clamp capture to tier ≥ 2** — parks and cue re-planning always see elements + forms.

Tests: 1519 unit/integration across 64 files; e2e gate added (`e2e/27-recipe-compose.spec.ts`: DOM off + compose → the priming ask carries `## Elements`, one user bubble).

## [0.3.4.0] — 2026-09-21

### Added — Jev support + settings rationalization (0.3.4 slate: #339–#343, PRs #344–#348)

Five lanes from the 2026-09-20 owner intake, planned on a live comparative probe (Jev 340–512 ms vs Zo 15–36 s per decision, 40–74×, 4/4 agreement) and shipped one full zo-loop cycle per lane; milestone `0.3.4` drained. Stabilization ships as `0.3.4.N` points on bug reports.

- **Settings: Zo username + token (#339, PR #344).** The Connection pane asks exactly two things — your Zo username slug and your access token; `deriveZoHosts()` fills the Zo.space endpoint and Zo web origin live (hand-edited Advanced values win, override-not-rewrite). The three endpoint fields moved into a collapsed Advanced section, and the owner-specific default space endpoint is GONE — fresh profiles get none, and space-backed features say so instead of silently querying someone else's tenant.
- **One save (#340, PR #345).** Exactly one Save Settings — sticky at the form end, visible from every tab, carrying the dirty marker. The duplicate in-card submit and the Prompts editor's scoped Save are gone; the editor's draft persists via the global save, and switching Modes auto-persists the outgoing edited draft (a failing draft blocks the switch instead of losing edits).
- **Jev foundation (#341, PR #346).** `lib/jev.js` (pure): decide-request builder, never-throw response parser, per-type confidence routing (noul vs choice confidences are not comparable — vendor model notes), question builders (click-choice, done-gate, cue-match), and the `redactStateForJev` boundary. Config: key + endpoint ride storage.local; enable/model/thresholds ride storage.sync. The options ⚡ Jev card ships DARK — off, no key — with a one-question Test probe (`JEV_TEST`) that works before opting in.
- **Jev fast path (#342, PR #347).** Done-gate: before a chained handoff turn, Jev (`noul` ≥ `jevDoneConfidence`) answers "is the goal already achieved on this page?" — a confident yes completes the run without the Zo round-trip (compose runs exempt). Click-pick: a failed click gets ONE Jev `choice` over the tab's clickable candidates (≥ `jevPickConfidence`) — a confident winner executes; anything else falls back verbatim. Every state passes the redaction boundary; timeline cards carry `⚡ Jev pick` / `⚡ Jev fallback` provenance. With Jev off, every flow is byte-identical.
- **The marriage — Zo drives Jev (#343, PR #348).** A config-gated prompt section (`## Jev-Assisted Steps`) teaches Zo the `{type:"click", pick:{question}}` vocabulary (default prompts byte-identical — offline evals 24/24 from cache); the executor's two-pass structure resolves picks in-page over a fresh candidate inventory and re-enters EVERY rail (sensitive submit probe, post-fill backstop, handoff boundary) on the resolved click — a Jev resolution can never bypass a gate. Low confidence parks the step: runs re-plan via the next Zo continuation (siblings continue), plain chats show the honest failed card.

Adversarial review caught two real defects pre-merge: CI's #309 hit-target sweep flagged the Jev card's sub-24 controls (fixed), and the J3 review round closed the J2 raw re-execution bypass (resolved clicks now re-enter every rail). Tests: 1516 unit/integration across 64 files (~4966 expects); 121 Playwright e2e across 43 numbered specs + 4 demo-gated. Live probe: `tests/test-prompts/probe-jev.ts`.

## [0.3.3.0] — 2026-09-20

### Fixed — UX bash (0.3.3 slate: #296–#315, PRs #316–#335)

Twenty atomic UX/a11y tickets from the 2026-09-19 comprehensive audit (static walkthrough + a Playwright probe driving the real extension through ~45 states × themes with a computed CSS audit). Every ticket ran the full zo-loop factory cycle with adversarial review; milestone `0.3.3` drained. Known issues will be addressed in `0.3.3.N` stabilization points.

- **Header & chrome (#296, #297, PRs #316, #317).** At dock width the header brand collapses to the icon so the page title keeps a ≥16-character budget (`e2e/28`); controls-bar labels bumped to 11px over a readable token, gated by a committed CSS-audit walker (`e2e/helpers/css-audit.ts` — computed WCAG contrast per theme, transitions frozen, `color(srgb)` parsing).
- **Messages & footers (#298–#302, PRs #318–#322).** A `--text-soft` readable floor (≥4.5:1) across all seven theme blocks with `--zo-muted-foreground` repointed — footer time/chips/reasoning/system notes clear WCAG AA in every theme (`e2e/30`); active-chat stream errors now persist as `{role:'error'}` records and re-render as the error card with working Retry after reload (`e2e/31`); handoff/compose continuation turns stamp the capture tier they actually used, so the context-tier chip appears exactly where users cannot watch the capture (`e2e/32`); the recipe run line is ONE live element (started → progress → terminal — inversion structurally impossible) with an inline ≥24px stop control; Skip on parked actions posts a persisted system note (count + action types; boundary wording for handoff parks).
- **Composer & pickers (#303–#306, PRs #323–#326).** The three set-once toggles render as one wrapping chip row instead of three permanent rows (`e2e/33`); all three picker popups carry a keyboard hint footer, an amber accent edge on the active row (≥3:1 non-text contrast), and `aria-activedescendant` wiring (`e2e/34`); same-title tabs get VSCode-style path disambiguation in the strip, the @ popup, AND the prompt manifest — unique titles byte-identical (`e2e/35`); the prompt inspector gains a Copy button (raw prompt to clipboard) with letter-spacing pinned normal (`e2e/36`).
- **Accessibility (#307–#310, PRs #327–#330).** Every icon-only control carries an accessible name, swept in e2e across panel + options (`e2e/37`); connection status mirrors into an sr-only text twin (WCAG 1.4.1, `e2e/38`); one 24px hit-target floor over 23 sub-24 controls — the sweep also caught the header theme button rendering the options switch's knob (`e2e/39`); one global `:focus-visible` ring, all `outline: none` strips removed (`e2e/40`).
- **Settings & onboarding (#311–#313, PRs #331–#333).** The prompts editor LIVE PREVIEW is pinned populated-on-load + Mode-switch (`e2e/41`); the Theme card moved to the About pane as "Appearance" with live-sync intact (`e2e/42`); the first-run tour now carries an in-card **Open settings** button and references no nonexistent gear icon or Test Connection control.
- **Recipes surface & i18n readiness (#314, #315, PRs #334, #335).** Recipe-library rows keep ▶ Run inline and move Save/Export/Rename/Delete into a per-row ⋯ overflow (Delete's two-click confirm with red styling lives in the menu); i18n surface (a) — onboarding, error cards, empty state — extracted via `tOr(key, englishLiteral)` (`_locales/en`: 14 → 35 keys) with a census gate pinned in `bun run lint` (the prompt-budget-gate pattern); surfaces (b)–(e) follow as `0.3.3.N` points.

Adversarial review rounds per ticket; the CI e2e job caught and fixed one wrong fixture assertion in review. Tests: 1482 unit/integration across 63 files (~4834 expects); 106 Playwright e2e across 42 numbered specs + 4 demo-gated.

## [0.3.2.0] — 2026-09-19

### Added — Zo-composed recipes (0.3.2 slate: #289 C1, #290 C2)

- **C1 — save a Zo-run as a recipe (#289, PR #292).** A completed `!handoff` run's executed flow no longer evaporates into the chat log: the executor completion feeds a **value-stripped observation sink** (one record per executed action + boundary parks), the done card offers **↧ Save as recipe**, and `RECIPE_COMPOSE_SAVE` assembles the log into a validated draft — `assembleComposedDraft` (retry collapse, same-page navigation dedup, boundary parks → human checkpoints, Zo fills → required params with NO default). A best-effort compose-cleanup pass (stable `## Composed Recipe Draft` marker) prunes and names; its output must pass `validateRecipe()` or the deterministic draft is kept. Library rows badge composed provenance (🤖 · unverified until the rehearsal passes).
- **C2 — `!recipe compose <goal>` (#290, PR #293).** Zo composes by driving: a handoff-engine run with a new `compose` boundary — navigate + non-submitish clicks only; **fills and submits are refused in code**, never prompt-only. Zo parks at forms (**value park** cards), ambiguities (`done(response:"PARK: q | a | b")` → **choice** cards), and submits (**checkpoint** cards); the human fills on the live page and resumes. The human's actions stream into the same observation log (`source:'human'`, the recorder's redaction unchanged) and become the draft's param defaults — the only way a default enters a composed artifact. Compose sessions are single-armed (bidirectional with the recorder) and disarm on every exit path.
- **Rehearsal semantics.** Composed drafts ship `draft:true, composedBy:'zo', verified:false`; the first `!recipe run` is a mandatory rehearsal — checkpoint cards without "Skip check", `force` refused — and passing it promotes the entry (`verified:true, draft:false`, patch bump). Aborted/failed rehearsals leave the draft unverified.
- **Safety invariants (machine-checked).** The E-INVARIANT holds at compose time for both producers; no Zo-invented value can persist (the sink strips values at source; cleanup replies that author literal or hybrid fill values are rejected via the anchored `literalFillValueCount`; sensitive-page spans collapse so human values on checkout/payment pages never persist); the `fill_form` batch shape no longer bypasses handoff boundaries (also closed a pre-existing readonly hole found by review); rehearsal promotion verifies the entry is the artifact that actually rehearsed.
- **Prompt evals.** New `recipe-compose-cleanup` + `recipe-compose-instructions` cases; cache refreshed — 24/24.

Adversarial review: 3 rounds across the two lanes (C1: 2 rounds; C2: 2 rounds incl. a critical `fill_form` boundary bypass), all findings fixed and re-verified. Spec: `docs/superpowers/specs/2026-09-19-0.3.2-slate-design.md`.


## [0.3.1.1] — 2026-09-19

### Fixed — stabilization round 1 over the recipes R2/R3 surface (#280–#284)

Verification round (owner-called, run through the zo-loop factory, work item `311`): deterministic half green (verify 4/4, evals 22/22, qa-matrix 9/9) + a conformance/adversarial review of the R2+R3 diff vs #256/#257. Five findings, all fixed in PR #279:

- **`!recipe list` surfaces provenance (#280).** Workspace-sourced rows show 🌐 origin + last-run status — drift visible on the command surface, per the R2 spec's "drift is visible, not hidden".
- **Library rows badge last-run status (#281).** `recipeList()` derives each recipe's most recent run (the runs store was already loaded); rows show it; `RecipeListItem.lastRun` in the schema.
- **Library footer gains the 📖 Guide link (#282).** The popup links to `docs/guide/recipes.md` on the docs site (#257 conformance).
- **Inline rename commits once (#283).** The Enter + blur race double-sent `RECIPE_RENAME` and errored on the moved key; a committed flag makes the first commit win.
- **Export provenance documented (#284).** The guide states the SKILL.md boundary: values redacted, page-recorded labels/checkpoint text/generate prompts ride — skim before sharing.

Review-lane hardening: `lastRunStatus` guards against null/corrupt library entries (user storage must never 500 the list).

## [0.3.1.0] — 2026-09-19

### Added — Recipes R2 + R3 (0.3.1 slate: #256, #257)

- **Workspace write-back (#256).** `!recipe save <name> [path] [--force]` writes a local recipe to `/home/workspace/recipes/<slug>.json` over deterministic MCP `write_file`; the learned-recipe card offers **↥ Save to workspace**; an existing target renders an overwrite confirm card. Content drift bumps the patch version; the round-trip (save → load → validate → replay) is byte-equivalent. After a healed run whose origin is a workspace file, the completion line offers **↥ Save healed cues** — `RECIPE_SAVE_HEALED` patches the healed `{index, type, cues}` into the *parameterized* source file (the run's substituted copy never travels), so parameterization survives the write-back and re-imports need no second heal.
- **Recipe library panel (#257).** The **🧾 Recipes** button opens the library: run / rename / delete / import / save-to-workspace per row, params + source badges, an import footer (`read_file` → `validateRecipe` → local library, with the validator's errors on refusal), and a corrupt-entry-tolerant `RECIPE_LIST` payload. Deleting touches the local entry only — workspace files are never removed.
- **SKILL.md export (#257).** `RECIPE_EXPORT` bundles recipes to `/home/workspace/Skills/<name>/SKILL.md` + `references/recipes.md` (`buildRecipeSkillExport`): frontmatter per the skill protocol, params without defaults, redacted step tables (captured literals masked, `{{param}}` refs kept, `contextFile` as path-only). Documentation only — Zo can describe and suggest flows; execution stays extension-side.
- **User guide.** `docs/guide/recipes.md` — record/run/checkpoints/generated fills/healing, the recorder's limits, and the safety model.

## [0.3.0.1] — 2026-09-18

### Fixed — stabilization round 1 (recipes player + recorder)

QA round over the v0.3.0.0 release: full deterministic gates (verify 4/4, evals 22/22, unit 1394/0, qa-matrix 9/9, e2e 63) + a recipes spec-vs-impl conformance review lane. Findings filed as #266–#270, all fixed in PR #271:

- **Sensitive-page submit probe covers recipe clicks (#266, P1).** The probe was structurally inert for `recipe_step` actions — an UNdeclared submit-text click on a payment page would auto-click. The player now arms `sensitive` on the action; both executors probe the resolved target before clicking and refuse a form's submit control; the run parks `blocked`.
- **`waitFor{url}` implemented (#267).** Both executors poll the tab URL; the timeout is a plain failure that no longer burns the healer one-shot.
- **Recorder captures navigations (#268).** Learned multi-page recipes re-navigate on replay; consecutive same-page navigations dedupe; `expectUrl` is origin+path per spec (query churn tolerated, host now verified).
- **Done summary persists (#269).** The evidence list lands on the run's conversation as a system message and survives reload.
- **Conformance polish (#270).** Force resume records an unverified-postcondition warning (surfaced on the progress line); recorded checkbox direction replays correctly; `RecipeRun.warnings` in the schema. The question-cue validate warning is deferred to R2/R3 with rationale on the issue.

## [0.3.0.0] — 2026-09-18

Feature slate release — the 0.3.0 prompt lane, the Recipes flagship, the 0.2.9 quick-wins train (never separately tagged), and the #243/#244 review rounds. First release since v0.2.8.15.

### Added — 0.3.0 prompt-optimization lane (#235–#239, PRs #247–#251)
- **Versioned "cobrowse protocol" Zo skill (#235, flagship).** The action-protocol prompt ships as a versioned workspace skill installed via MCP `write_file`; the per-turn prompt tail slims to a pointer (assistant turn context ~259 → ~89 tokens).
- **Prompt trim round 2 (#236).** One not-attached contract (was ×3), schema-only `fill_form` preference (was ×2), terse pull-action annotations, persona-variant dedup.
- **Established-thread minimal tail (#237).** Spike-gated: follow-up turns on a live Zo thread send a stub instruction tail instead of the full static instructions.
- **Prompt-budget CI gate (#238).** `bun run verify` stage 4 enforces committed per-mode × per-shape token ceilings — silent prompt growth now fails the gate.
- **`persona_id` spike (#239).** Live-verified GO: `create_persona{name,prompt}` → id, server-side system prompt composes with inline text (probe committed).

### Added — Recipes: repeatable multi-page workflows (#220 + #228)
- Typed Recipe schema with the machine-checked **no-auto-submit invariant** (`submitish` requires a preceding `human` step), validated at authoring AND replay time.
- Deterministic background player — no LLM per step; cue arrays resolved by the form-fill ladders; `human` checkpoints (captcha/OTP/payment/submit) park the run with resume-by-evidence.
- Cue-miss healer (one redacted re-ground turn → patched cues + patch version), **record mode** (learn a recipe from a manual run; sensitive pages collapse to one `human` checkpoint), and **generate-at-runtime fill values** (`generate{prompt,maxChars,contextFile,review}` — #228, with a review preview card and hard park-not-clip cap).

### Added — 0.2.9 quick-wins train (#52/#54/#51/#53)
- **`read_file` pull action (#52)** — on-demand workspace file contents via MCP, live JSON-array shape handled.
- **Chat tabs round 2 (#54)** — pin, restore-on-restart, tab-menu export.
- **Export delta (#51)** — `/export` bang, page export, reader-view PDF, `SAVE_CONVERSATION` workspace write.
- **Write-assist round 3 (#53)** — streaming into the popover, follow-up chips (Shorter/Formaler/custom) on a short-lived thread, one unified field-write pipeline.

### Security
- **#243 attack-surface review round** (PR #253): 7-surface verdicts, output-sink inventory, adversarial prompt-injection e2e — trust boundary holds; verdicts in `docs/qa/security-review.md`. In-round hardening: **capture never sends sensitive field values** (the #26 gate's redaction now applies to context capture too) + prompt-injection threat section.

### Fixed
- **↗ Open-in-Zo renders on a fresh panel open (#233, PR #241).** `zoWebOrigin` is loaded at service-worker startup and exposed via `GET_CONFIG` instead of only the `storage.onChanged` path.
- **Esc-cancel no longer leaves a ghost streaming message (#234, PR #242).** User-initiated cancels drop the aborted turn's frozen "processing…" pill; chat-switch cancels keep it.

### Docs & tooling
- Sept-2026 competitive refresh of the sidepanel-AI field (PR #262): slate re-audit + new gap issues #258–#261.
- 0.2.8 stabilization bash closed with exit record + waivers; QA-agent findings queue drained (`v0.2.8.1`–`v0.2.8.15`); Swamp factory machine + coverage sweep + `/updates` docs page.

## [0.2.8.15] — 2026-09-13

### Fixed — stabilization bash point release
- **Returning to a streaming action turn restores its live progress (#169).**
  The bubble re-created on switch-back only replayed prose, so a cobrowse
  action turn — whose accumulated text is the JSON envelope — rendered a blank
  bubble that never updated until `STREAM_DONE`. It now re-creates the same
  tagged "Preparing actions…" placeholder the first chunk creates.

## [0.2.8.14] — 2026-09-13

### Fixed — stabilization bash point release
- **Closing a background chat's tab no longer orphans its stream (#168).**
  `closeChatTabById` cancelled the in-flight stream whenever the closed tab's
  chat owned it — including a chat running in the background. That turn was
  already accumulating into the conversation, so the cancel killed the port
  mid-flight and the answer never landed (the chat was left with a skeleton
  that never resolved). Only the chat the user is viewing now cancels on close;
  deleting a conversation still cancels too.

## [0.2.8.13] — 2026-09-13

### Fixed — stabilization bash point release
- **Picker send-once assertions are deterministic (#167).** The QA matrix's
  m4 specs graded `lastAskBody()` before the follow-up ASK had been recorded
  — an assertion could read turn 1's body (or `null`), which surfaced as a
  phantom "`## Skills to Run` residue" finding. Both specs now poll
  `recordedAsks()` until the ask they intend to grade has landed, and the
  skills spec is un-`fixme`'d. The product contract itself held: picked chips
  are snapshotted into the turn and cleared before the `ASK_ZO`.

## [0.2.8.12] — 2026-09-13

### Fixed — stabilization bash point release
- **The run's chat tab is marked while a handoff run works (#166).** The spec
  promises a run-tab marker, but only the extension badge existed — a
  delegated run's chat tab looked like any other streaming chat.
  `tabTitleFor` gained a `handoff` flag and the tab bar marks the run's chat
  while the run is live, clearing it when the run leaves the loop.

## [0.2.8.11] — 2026-09-13

### Fixed — stabilization bash point release
- **Parked handoff actions reach the review card, and backstop refusals park
  (#163).** Boundary-parked actions were display-only rows on the batch card —
  nothing added them to the #26 review card and nothing could run them, though
  the spec has the user perform them. They now register as pending actions
  (Run All / Skip), on the live chat or on the conversation when the turn was
  backgrounded. Separately, the sensitive-page submit backstop and the
  post-fill action-button rule fire before the boundary check and returned a
  bare `blocked`, so on a run those refusals never entered the park log
  (under-counting "parked for the user") and rendered as failures; they now
  carry the park marker and the action while a run is active.

## [0.2.8.10] — 2026-09-13

### Fixed — stabilization bash point release
- **Handoff actions no longer follow the browser's focus (#161).** The visible
  execution path sent its actions against the panel's `currentContext` tab,
  which `adoptActiveTabDisplay` replaces on every tab switch — so focusing a
  different tab mid-run pointed the run's DOM actions at that page while Zo
  kept receiving the pinned tab's capture (acting on one page, believing it was
  on another; the spec pins a run to one tab). Both paths now resolve the tab
  from the run's stamped pin, and parked-action URLs come from that tab.

## [0.2.8.9] — 2026-09-13

### Fixed — stabilization bash point release
- **Stopping an already-finished handoff run is a no-op (#160).** `HANDOFF_STOP`
  saved the run even when the abort was rejected because the run had already
  left the loop, which re-ran the completion notification (same id, re-alerted)
  and re-pushed the terminal update — the panel rendered a second
  "✅ Handoff done" line. The background now answers `run already done|aborted`
  without saving, and the panel renders each terminal line once per
  run + status (a paused run that resumes and later finishes still gets its
  own line).

## [0.2.8.8] — 2026-09-13

### Fixed — stabilization bash point release
- **Handoff continuation turns no longer replay send-once attachments
  (#159).** A continuation turn was built by spreading turn 1's `ASK_ZO`
  message, so anything the composer had attached for exactly one turn —
  picked skills, workspace files, tab excerpts, the screenshot flag — rode
  every chained turn. Skills re-ran turn after turn and stale tab excerpts
  were re-billed against Zo's thread for the life of the run. The contract
  now lives in `lib/handoff.js` (`SEND_ONCE_FIELDS` + `continuationPayload()`)
  and the loop builds each turn through it: identity and thread fields carry
  over, send-once fields never do.

## [0.2.8.7] — 2026-09-13

### Fixed — stabilization bash point release
- **The handoff run budget is now config-resident and tunable (#158).** The
  budget that caps an unattended run (turns / navigations / minutes) was only
  ever the library default — `HANDOFF_START` read a `budget` off the request,
  which nothing ever sent, so every run used the same hardcoded cap and no
  user could adjust it. `DEFAULT_BUDGET` is now part of the extension's config
  (`cobrowse_handoff_budget`, seeded from the library default and synced at
  startup like the other keys), and `HANDOFF_START` falls back to it when a
  request carries no explicit budget.

## [0.2.8.6] — 2026-09-13

### Fixed — stabilization bash point release
- **A handoff run that needs you now tells you (#157).** The spec promises a
  one-shot notification for done/blocked runs, but nothing ever transitioned a
  run to `blocked` — budget exhaustion and mid-run stream errors used `pause`,
  so someone who delegated a run and walked away was only ever notified when
  the goal completed. Those two stops now transition to `blocked` and fire the
  "Zo handoff needs you" notification; they remain resumable exactly like
  paused runs (the ▶ Resume control already covers both).

## [0.2.8.5] — 2026-09-13

### Fixed — stabilization bash point release
- **Handoff runs survive switching panel chats mid-run (#162).** A chained
  turn completing while its chat was backgrounded took the background-chat
  branch of `STREAM_DONE`, which only persisted the turn and parked its
  actions — no `EXECUTE_ACTIONS` carrying `handoffRunId`, so no continuation
  turn was ever chained and the run sat `running` forever with the ▶ badge
  stuck. The backgrounded branch now executes the active run's turn as a
  batch (pinned to the run's own tab — never the page the user switched to),
  without rendering rows into the visible chat and without parking the actions
  for a later double-run; a compact `🤖 Executed in background` record is
  persisted into the run's conversation so the turn's work is visible on
  return.

## [0.2.8.4] — 2026-09-13

### Fixed — stabilization bash point release
- **Action-timeline details are HTML-escaped (#155).** The action cards rendered
  `actionDetail()` — model-echoed selectors, URLs, and fill values derived from
  page content — into `innerHTML` unescaped. A hostile page could plant markup
  in a field name or attribute value that Zo quotes back in the action JSON,
  injecting markup into the trusted extension panel (MV3 CSP blocks script
  execution; UI spoofing and exfil-beacon markup were the realistic impact).
  The detail span is now escaped like every other text sink.

## [0.2.8.3] — 2026-09-13

### Fixed — stabilization bash point release
- **Handoff runs no longer leak into other chats (#165).** `activeHandoffRun`
  was panel-global: while a run was live, a manual query typed in ANY other
  chat carried the run's id and was conscripted as a handoff turn — hijacking
  the run's Zo thread and executing as a handoff batch. The run id now rides
  only sends from the run's own chat. A handoff turn that falls back to
  non-streaming (no stream port) now pauses the run honestly via the new
  `HANDOFF_PAUSE` message (the pause line's ▶ Resume re-issues it) instead of
  stranding it in `priming` forever, and the SW-restart sweep pauses stranded
  `priming` runs too. Priming runs are pausable in the state machine
  (`lib/handoff.js` transitions).

## [0.2.8.2] — 2026-09-13

### Fixed — stabilization bash point release
- **Paused handoff runs are actually resumable (#164).** "Extension restarted —
  resume to continue" used to be a dead letter: no resume path existed, so a
  paused run was stranded until the browser closed. The panel's pause line now
  carries a ▶ Resume control (`HANDOFF_RESUME`): the run transitions back to
  running and the panel re-issues the continuation turn with `handoffRunId`,
  re-registering the loop's turn context on the live port. Closing the run's
  chat tab now also aborts the run (as the 0.2.7 spec always said) instead of
  leaving it paused forever.

## [0.2.8.1] — 2026-09-13

### Fixed — stabilization bash point release
- **A superseded stream no longer costs its chat the answer (#156).** Sending
  a message in another chat while a stream was still in flight used to orphan
  the first turn: the stale-session guard dropped its completion and the chat
  permanently lost the reply (storage kept only the user message; a panel
  reload did not recover it). The superseded session's completion now
  persists into its own conversation — backgrounded accumulation, parked
  actions, and the footer's context fields all ride along. Rendering may
  still go stale; the answer never does. Regression-tested in
  `tests/integration/extension-flow.test.ts` (red on the old code, green with
  the fix).

## [0.2.8.0] — 2026-09-05

### Added — conversation-id debug tooling (the 0.2.8 stabilization bash's enabler release)
- **`#con_…` conversation-id chip on assistant footers.** Every assistant turn
  whose conversation has a Zo thread id shows a muted chip with the truncated
  id; hover reveals the full id; click copies it for bug reports. Always the
  conversation's real Zo thread — never a derived handoff run sessionId.
- **↗ Open in Zo.** When Settings → Connection → **Zo Web Origin** is
  configured (the host of your Zo chat URL, e.g.
  `https://<slug>.zo.computer` — not derivable from the API token, so
  user-configured), assistant footers and history cards gain an ↗ action that
  opens `https://<slug>.zo.computer/?chat=<conversation_id>&t=chats` — the
  exact thread in Zo's web UI. Empty origin = no ↗ anywhere; the chip alone
  still copies.
- **History cards join in.** Chats with a Zo thread show ⧉ (copy id) and ↗
  (open in Zo) beside ✎/⬇/🗑.
- **`lib/zo-links.js`** — pure URL builder + id truncation with schema
  contract (`tests/schemas/zo-links.ts`); ids must match the real `con_*`
  shape, origins must parse as http(s); callers hide the affordance on
  invalid input — no dead links.
- **Settings** — "Zo Web Origin" field on the Connection card (synced, not a
  credential); non-empty values must parse as http(s) or Save flags it.
  Spec: `docs/superpowers/specs/2026-09-03-0.2.8-stabilization-slate-design.md`.

## [0.2.7.1] — 2026-09-05

### Fixed — stabilization round (2026-09-05 end-to-end + usability pass)
- **Esc-to-stop works anywhere in the panel (#133).** The "Press Esc to stop"
  gesture previously only fired while the composer was focused; focus leaves
  the composer in common flows (clicking a message, a chat tab, a footer).
  Esc now cancels the in-flight stream from the panel level; autocomplete
  popups consume Esc first (closing the popup never cancels the stream).
- **Chat-tab streaming dot is background-only (#135).** The pulsing dot now
  marks only background chats that are still generating — it no longer
  renders on the tab the user is already watching.
- **＋ New chat no longer kills an in-flight stream (#134, option A).** The
  stream backgrounds like any tab switch: pulsing dot on the old tab, chunks
  accumulate, actions park instead of auto-running. The "streams survive
  switches" behavior is no longer unreachable via the most obvious gesture.
- **Handoff done no longer repeats the digest (#138).** The run-completion
  status line is compact (`✅ Handoff done`); the deliverable renders once,
  as the turn's answer. Previously the full done() response (with raw
  markdown headings) rendered a second time inside the status line.
- **Form review card finished (#139).** "Fill 1 field" plural fixed; the
  Run All / Skip bar no longer competes with the card's Fill / Cancel (one
  decision per turn); the card is finally styled — amber-bordered card,
  reason chips as pills, consistent label+input rows (it previously rendered
  with zero CSS).
- **Header selectors legible at panel width (#140).** Model / Persona / Mode
  are now stacked label-over-value groups with weighted widths — Mode (the
  per-task switch) gets the widest group and reads in full at the ~400px
  dock width; Persona (set-once) the narrowest.
- **Popups follow the theme; theme menu readable (#141).** The select-shim,
  `/` skills and `@` tab popups used undefined CSS tokens (`--bg-card`,
  `--bg-secondary`) so they always rendered with dark fallbacks — now they
  use `--bg-elevated` and follow light/sepia/forest/ocean themes. The theme
  menu's unselected options were near-invisible for two stacked reasons:
  muted label color, and each option carrying a `data-theme` attribute that
  collided with the global `[data-theme="…"]` variable scopes — re-coloring
  every label with its OWN theme's text (dark themes = pale-on-light).
- **Emoji fallbacks (#142).** The UI font stacks now fall through to
  'Apple Color Emoji' / 'Segoe UI Emoji' / 'Noto Color Emoji' so UI emoji
  render on systems that have an emoji font but don't alias it by default
  (common on Linux); also defined the phantom `--font` token.

### Added — regression coverage promoted from the stabilization pass (#137)
- Four new e2e specs: `19-error-paths` (Esc cancel incl. focus-outside, 401
  error card, failed-action UX, conversation threading), `20-chat-tabs-parking`
  (streams survive switches AND ＋; backgrounded actions park — page untouched
  until Run All), `21-history-ops` (rename / export download / delete incl.
  the active chat), `22-bang-commands` (`!summarize`, `!context`, `!handoff`
  stop, digest-renders-once). Mock Zo server gained `unauthorized` (401) and
  `fill-slow` (slow fill envelope) scenarios.
- Drift: Zo pruned its MCP catalog 93→79 tools (removed `use_integration` et
  al.); baselines re-pinned (#136) and the snapshot floor test loosened
  accordingly (the required-tools loop is the real gate).

## [0.2.7] — 2026-09-02

### Changed — Lane B: cold-start lazy-import trim measured and rejected (2b)
- **Micro-bench verdict: no-op by the evidence rule.** The whole SW module graph
  (background.js + all lib/, ~260KB) evaluates in **~10–18ms** (fresh-subprocess samples,
  `scripts/bench-cold-start.ts`) — real cold-start cost is worker-spawn + first-connection
  overhead, which lazy imports can't touch. Lazy-loading surgery would save single-digit ms
  at best, so 2b closes as a documented no-op (numbers in `perf-baseline.md`).
- **2a/2c remain evidence-gated** on the owner's on-device diagnostics export (recipe in
  `perf-baseline.md`), now analyzable thanks to the 2-0 trace correlation.
### Added — observability: per-turn trace correlation in diagnostics (Lane B 2-0)
- **Every diagnostics entry is now trace-tagged**: the background stamps a `traceId`
  (`turn-<sessionId>[:<chatId>]` for streams, `exec:<target>` for action batches) onto
  `lib/debug-log.js` entries, so a "Copy diagnostics" export groups into per-turn timelines
  instead of a flat hop list — the instrument the Lane B perf measurements run on.
- **SW startup is measured**: the worker's script-eval duration (`startup · worker-eval`) is
  recorded once debug mode resolves — the cold-start compute the #67 baseline names as the
  dominant cost.
- Exports are versioned (`version: 2`); the metadata-only privacy contract is unchanged.
  Panel chunk-paint spans land with item 2c, only on evidence.
### Changed — prompt trim: #26 safety rules stated once, not twice (Lane A)
- **One shared rule block**: the no-secrets / never-click-after-fill rules used to ride TWICE on
  every action turn — once at the end of the action schema and again inside cobrowse's
  instructions. They now live once in `lib/prompt.js#SHARED_SAFETY_RULES` and compose a single
  time. Measured (audit fixture, pre-trim worktree vs post-trim): **−42 to −43 tokens on every
  cobrowse action turn** (~10% of a tier-0 action tail); read turns and all other modes
  byte-identical.
- **Evals refreshed live** (19/19 green; cobrowse action cases re-fetched). New `EVALS_MODEL`
  env pins a live-catalog model for refreshes when Zo's server-default model is disabled
  upstream (which it was — `qwen3.8-max-free` 503 `model_not_found` at refresh time).
- Guard tests now assert the schema/instructions do NOT restate the rules and that
  `buildPrompt` composes them exactly once per action turn (zero times on read turns).
### Added — streaming-reasoning probe: incremental thinking live-verified (#110)
- **`tests/test-prompts/probe-streaming-reasoning.ts`** — live SSE probe (event-shape timeline +
  reasoning-key classification, per-model verdict) answering the open question: reasoning
  **does stream incrementally** (GLM53F: 894 thinking-delta events long before the terminal),
  and the panel's existing `STREAM_REASONING` path consumes it. No new implementation was
  needed — the item closes as verified-by-probe (findings in `QA_REPORT.md`). Bonus finding:
  `zo:openai/gpt-5.6-sol` is disabled upstream.
### Fixed — stale-build guard: extension updates refresh open tabs (#109)
- **Kills the "still broken after reload" loop**: after an extension update, open tabs kept
  running the OLD content script until they navigated. The background now re-injects the fresh
  `content.js` into open http(s) tabs on `onInstalled(update)`, and the panel shows a one-time
  dismissible "Extension updated" banner.
- **`content.js` is injection-idempotent**: a window-level guard flag makes re-injection a no-op
  (no double-bound listeners, no duplicate write-assist widget) — verified by test.
### Added — chat export: download a conversation as Markdown (#108)
- **⬇ Export on every history card**: serializes the conversation to a clean Markdown
  transcript — title header, role-labeled turns with timestamps, the 💭 reasoning as a
  blockquote, context-tier chip and duration on Zo turns — and downloads it as
  `zo-chat-<slug>-<date>.md`. System/error rows are omitted; it's the conversation a reader
  wants, not a debug log.
- Pure serializer in `lib/export.js` (schema + unit tests); the panel only triggers the Blob
  download — no new message types.
### Added — handoff polish: badge marker, finish notifications, changelog-drift gate (#103)
- **▶ extension badge while a handoff run is live** — visible even with the panel closed;
  cleared when no run is active.
- **One-shot `chrome.notifications` on handoff done/blocked** ("the point of delegating is
  walking away") with the goal + stop reason; paused/aborted stay panel-only (new
  `notifications` permission).
- **`bun run lint` now fails on docs-changelog drift**: `scripts/sync-changelog.ts --check`
  verifies the docs-site `[Unreleased]` mirror matches root `CHANGELOG.md` (the mirror had
  silently gone empty once); `bun scripts/sync-changelog.ts` re-syncs it.
### Added — `!handoff`: delegate a goal to Zo as an unattended run (#102)
- **`!handoff <goal>`** starts a read-only handoff run from the panel: Zo works the pages
  unattended (navigate/extract/scroll), the panel executes each turn's actions as one batch,
  and the background chains turns until Zo reports the digest via `done()` — budget-capped,
  boundary-parked, stoppable via the ✕ on the live progress line.
- **Chained-turn adoption**: the loop re-enters the stream with derived sessionIds
  (`<base>-h<n>-…`); the panel adopts descendants of its own sent turn instead of dropping
  them as stale, so the whole run renders live in the run's chat tab.
- The run's state pushes (`HANDOFF_UPDATE`) render a compact progress line (pages · turns ·
  parked · minutes) and an honest end card — ✅ done / ⏸️ paused (with reason) / 🛑 stopped.
### Added — handoff run loop: the background half of delegate-mode runs (#101)
- **`HANDOFF_START` / `HANDOFF_STOP` / `HANDOFF_STATUS`** message types (message-contract test
  enforced) + a **`HANDOFF_UPDATE`** background→panel push (declared in a new
  `BACKGROUND_PUSH_TYPES` schema list — pushes get no router case by design).
- **The loop is event-driven, never SW-resident**: each turn's `EXECUTE_ACTIONS` completion
  re-enters `askZoStream` with a continuation turn (progress report + budget line from
  `lib/handoff.js`) and a fresh capture of the driven tab. Run state persists in
  `storage.session` (`cobrowse_handoff_runs`); an MV3 service-worker restart pauses the run
  ("extension restarted — resume to continue") instead of stranding it. `done()` completes;
  budget exhaustion and mid-run failures pause honestly.
- **Boundary enforcement in the executor**: under a run's boundary mode, interactive actions
  (click/fill) are refused *before execution* and parked into the run's park log
  (`handoffParked` results) — parking never stops sibling actions. 0.2.7 runs are `readonly`.
### Changed — version/docs hygiene (#96)
- **`package.json` version mirrors the extension manifest** (was `0.1.0` while the manifest said
  `0.2.5`); `bun run lint` now **fails on drift** between the two files, so the release-prep rule
  ("bump both together") is self-enforcing.
- **`docs/roadmap.md` is a pointer, not a snapshot** — its hand-maintained status claimed v0.2.0
  was current; it now points at the authoritative `BACKLOG.md` / `CHANGELOG.md`.
- **The docs-site changelog mirror is re-synced** — its `[Unreleased]` section had been left empty
  while root `CHANGELOG.md` accumulated the 0.2.6 slate.
- **`STREAM_RECONNECT_DONE` is live**: the sidepanel's handler case existed but nothing posted it;
  the background now sends it after a successful retried attempt (completes the #95 dead-code sweep).
### Fixed — `Reconnecting…` banner actually shows on transient stream failures (#95)
- **The banner was dead code on the exact path it was built for (QA finding D, P4)**: on a
  retriable network error the background posted a `STREAM_ERROR` *before* retrying, which the
  panel treats as terminal — the session died, the "➳ Reconnecting… attempt 2 of 3" banner was
  ignored, and recovery only rendered through the inactive-`STREAM_DONE` fallback.
- The streaming impl no longer posts premature errors: retriable failures stay silent during
  backoff (the banner shows via `STREAM_RECONNECT`), and the one terminal `STREAM_ERROR` arrives
  only after all retries are exhausted. 4xx/in-stream Zo errors keep their specific messages.
### Fixed — Test Connection & Settings honor the configured API endpoint (#94)
- **New "API Endpoint" field** in Settings → Connection: `zoApiUrl` existed in storage (and was
  seeded by the e2e harness) but had no UI — self-hosted / overridden gateways were unconfigurable.
- **Test Connection now tests what you configured**: it posted to a hardcoded
  `https://api.zo.computer/zo/ask`, so a custom endpoint could never pass (QA finding B, P3).
  It now posts to the field's value (default unchanged) and error messages quote the actual URL
  tried. The model/persona dropdown loaders derive their `/models/available` +
  `/personas/available` URLs from the same origin. Reset-to-defaults clears the field.

## [0.2.6] — 2026-08-30

### Fixed — `@` tabs and chip strip show page titles (#72)
- The `@` tab autocomplete and the tab-context chip strip rendered bare hostnames — with two
  `github.com` tabs open the entries were indistinguishable. Both now lead with the page title
  (host dimmed/secondary in the popup; host + full URL in tooltips).

### Fixed — skills picker (`/`) re-fetched on every open
- **Cache survives service-worker restarts (#73)**: the MV3 SW is killed after ~30s idle, which
  wiped the in-memory 5-min skills cache — the `/` picker showed "Loading skills…" on essentially
  every open. New `lib/sw-cache.js` (`createSessionCache()`) keeps the memory fast-path but backs
  the cache with `chrome.storage.session`, so it survives worker restarts; the vision model-catalog
  cache gets the same treatment (`cobrowse_skills_list` / `cobrowse_catalog_cache`).
- **Truncated listings are loud, not silent**: the skills bash listing now carries a
  `##SKILL_COUNT n` line, and a listing cut short by a server-side output cap surfaces an honest
  error ("truncated or unparseable — refresh to retry") instead of a silent empty list. When the
  workspace holds more skill folders than were listed (folders without a parseable SKILL.md head),
  the picker shows "+N more skill folders not listed — ⟳ refreshes."

### Added — `%` picker: hand Zo a whole FOLDER as context (#74)
- Directory rows in the `%` browser gained a **＋** affordance beside click-to-navigate: arming a
  folder rides its path in `## Referenced Files` (Zo lists/recurses server-side — the wire format
  was already paths-only). Folder chips render 📁 with a trailing slash; the section instruction
  line now teaches "files: read them; directories: list/recurse as needed."

### Fixed — theme consistency across surfaces (#65)
- **Live theme sync**: changing the theme in the sidepanel popover now updates an open Settings
  tab immediately (and vice versa) — both surfaces follow `storage.onChanged` for
  `cobrowse_theme` instead of only reading it at load.
- **Write-assist popover follows the theme**: the page-injected shadow-DOM widget now resolves
  `cobrowse_theme` (dark → dark widget; light/sepia/forest/ocean → light; system mirror follows
  `prefers-color-scheme`, live) via CSS custom properties + a `:host(.zo-wa-dark)` block — it no
  longer ships hardcoded light colors.

### Added — sticky DOM context toggle (#69)
- A **🧩 DOM** toggle now sits beside the 📷 Image toggle in the tab-strip row. When OFF, **no page
  DOM is ever attached** — `decideTurn` caps every turn to the URL/title pointer, whatever the Mode
  or context policy decided (including `!context`, which shows an inline note when capped). The
  setting is sticky (`storage.sync`, default on) and the tier chip / prompt inspector show the cap
  reason, so preview and send can't diverge.
- **Precedence**: an armed 📷 with the DOM off ships pixels as a **screenshot-only** turn — tier 0
  with just `## Screenshot` (`shotOnly` rides ASK_ZO; `buildPrompt` renders the section via
  `opts.screenshotOnly`). The tier-0 auto-active-tab reference (T1 excerpt) is also capped — OFF
  means URL/title pointer only. While capped, the policy state doesn't record the capture hash, so
  re-enabling re-attaches normally instead of trusting a "context already sent" that never went out.

### Fixed — tier-0 prompt bloat (#70)
- **Exactly ONE content-not-attached disclaimer per tier-0 turn**: Lean turns and
  read-downgraded turns stacked the generic honesty tail on top of a disclaimer already present
  in the prompt (~120 tokens of pure duplication every tier-0 turn). The generic tail is now
  suppressed when Lean's contract instructions or the read-downgrade short variant already
  disclaimed. `lean-pointer` eval cache refreshed live.

### Fixed — Model/Persona/Mode dropdowns open on mouse click in the side panel (#62)
- Native `<select>` popups don't open on mouse click inside the side-panel shell (a Chromium
  quirk invisible to our tab-based e2e — keyboard still worked). The three controls-bar dropdowns
  now render through a **select shim**: the native select stays in the DOM as the data source
  (every existing `change` listener, including Settings-override merging, untouched) while a
  custom trigger + popup — the same pattern as the `@`/`/`/`%` pickers — handles the interaction,
  with full keyboard support (↑/↓/Enter/Esc).

### Changed — page title folded into the header (#63)
- The standalone page-bar row (◈ + page title) cost a full vertical line. The title now lives in
  the header between the brand and the action buttons — truncating, with the full URL as tooltip —
  reclaiming one line of chat space. `#page-url` id and painting logic unchanged.

### Added — TTS voice picker (#64)
- Settings → Speech gains a **TTS Voice** dropdown (the speak path already passed `voiceName`
  from `zoTtsVoice` — there was just no way to set it). Populated from `chrome.tts.getVoices()`,
  filtered by the configured language prefix, "System default" when unset; re-filters when the
  language changes. Zero-voice systems (headless, minimal Linux) get an honest disabled state
  with a hint instead of an empty list.

### Added — debug mode + perf baseline (#67)
- Settings → **Debug & Diagnostics**: a toggle that turns on a metadata-only timing ring in the
  background (message hops, capture durations, stream durations — capped at 500 events) plus a
  **Copy diagnostics** export for bug reports. Privacy enforced in `lib/debug-log.js`: scalar
  extras only, strings truncated, never page text/prompts/tokens; disabling clears the buffer.
- `docs/qa/perf-baseline.md`: the evidence-first baseline — prompt/policy compute measured at
  microseconds (not worth optimizing), the real costs named (SW cold start, message hops, stream
  latency) with an on-device measurement recipe using the new instrument.

### Added — i18n scaffolding (#68)
- `chrome.i18n` is wired for future localization: `_locales/en/messages.json` (default locale),
  manifest `name`/`description` via `__MSG_` placeholders (strings byte-identical — asserted),
  a pure `lib/i18n.js` (`t()` + `applyI18nDom()` walking `data-i18n*` attributes), and a pilot
  set of sidepanel strings migrated. **Scope: UI strings only** — prompt templates stay English
  (they're LLM instructions, not user-facing text). CI guard test: every `data-i18n` key must
  resolve in every locale dir; message entries must carry translator descriptions.

### Added — prompt-bloat audit (#71)
- `bun scripts/prompt-audit/prompt-audit.ts` runs `describePrompt` across the mode × turn-shape
  matrix and writes **`docs/qa/prompt-bloat-audit.md`** — per-section token-cost tables. Findings:
  tier-0 duplication already fixed (#70); the next trim target is cross-mode instruction overlap
  (no-submit/no-secrets rules restated across persona/systemPrompt/instructions); elements/forms
  caps look right; tabs/skills/files sections are cheap; `approxTokens` overstates screenshot
  sections (base64 bills as image tokens, not text). Trims land only with before/after totals +
  an evals refresh.

### Added — test safety net + real-panel manual QA checklist (#66)
- **Coverage audit** (`docs/qa/coverage-audit.md`): a per-module line/branch snapshot of the
  suite with verdicts and the dark corners named (background SSE retry/reconnect, sidepanel
  render branches) — the basis for what this slate's tests cover.
- **Coverage report in CI**: `bun run test:coverage` runs on every push/PR and uploads an lcov
  artifact (advisory — no hard threshold while the bigger files are still climbing).
- **Real-panel manual QA checklist** (`docs/qa/manual-panel-checklist.md`): the structured
  release gate for the class of bugs automation structurally cannot see (the side-panel shell
  isn't CDP-drivable, so our e2e drives the panel as a tab — exhibit A: #62). Dropdowns,
  toggles, theming, pickers — each with the expected result spelled out.

## [0.2.5] — 2026-08-30

### Changed — mode surface rationalized (5 modes, leaner prompts)
- **Lean Mode 🪶 (URL-only, no page interaction)** — a new built-in Mode that
  sends only the URL + title (tier 0) and a fetch-it-yourself contract: Zo
  never sees the page, fetches the URL itself with its web tools when needed
  (and says so plainly when the page is inaccessible/geoblocked instead of
  guessing), never returns browser actions, and writes + cross-references
  notes when the request is note-shaped. Spec:
  `docs/superpowers/specs/2026-08-29-lean-mode-design.md`.
- **Mode lineup 6 → 5** — Summarize and Research merged into **Ask** (they
  were tier-1 readers differing only in query phrasing). Chats with them
  active migrate to Ask on load; `!summarize` / `!research` keep working in
  Ask; per-mode Settings overrides migrate onto Ask only when Ask had none.
- **Tier-0 honesty in every prompt** — turns that attach only the URL/title no
  longer claim "using the page content provided"; the tail now says content
  was not attached and licenses Zo to fetch the URL itself (or `read_page` on
  action-mode follow-ups). Applies to all modes on tier-0 turns.
- **Bang aliases trimmed** — `!qa` (use `!ask`) and `!dom`/`!ctx` (use
  `!context`) removed; `!help` now lists the full, accurate canonical set.
- **Quick-action chips fixed** — chips now send their stored prompt (the
  click handler previously sent the display label and ignored `prompt`), and
  the defaults are cut to two non-duplicative entries (Fill forms with test
  data, Extract links); custom chips in Options are untouched.
### Added — typed-schema coverage completed
- Every module in `extension/lib/` now has a Zod contract under `tests/schemas/`:
  five new schema files (parse-output, mcp, vision, intent, zo-prompts) cover the
  Zo response parser's channel triple, the MCP JSON-RPC envelopes, the live
  `/models/catalog` entries + vision-gate outputs, the intent classification,
  and the generate-mode reply (external Zo data). Schema-conformance blocks were
  wired into the corresponding test files; the runtime stays plain JS by design.

### Added — UX polish + context transparency
- **📷 Image toggle (send-once screenshot)** — a chip at the end of the tab
  strip arms ONE turn with a page screenshot: no `!context` prefix, no Mode
  hunting. Arming flips the MODE dropdown to Visual (unchecking before send
  restores it); the send forces tier 3, shows a 📷 Screenshot pill on the
  user bubble, then auto-clears the toggle (Mode stays Visual). The prompt
  inspector mirrors the force before sending, and the capture itself stays
  truthful (the vision gate can still skip a non-vision model; the 📷 footer
  chip only lights when pixels actually rode the turn).
- **Context-tier chip on every assistant footer** — 🔗 URL only / 📝 Text /
  🧩 Elements / 📷 Screenshot, tooltip = the context-policy decision reason;
  persisted on the message so history re-renders keep it. Makes the per-turn
  token story visible without opening the prompt inspector.
- **Empty-state starter chips** — a fresh chat shows four clickable starting
  points (summarize / `!context` peek / extract links / research) that prefill
  the composer; the card retires itself on the first message.
- **Copy button on code blocks** — every rendered fenced block gets a Copy
  button (clipboard write + label flip). Also fixes a double-escape bug where
  code blocks displayed literal `&#39;` entities.
- **⬇ Latest pill** — appears when the chat log is scrolled away from the
  bottom (e.g. while reading during a stream); clicks snap back.

### Fixed — 📷 screenshots never reached Zo on real Chrome
- **`<all_urls>` host permission**: `chrome.tabs.captureVisibleTab` requires the literal
  `<all_urls>` pattern (or an activeTab gesture) — the manifest's scoped wildcards
  (`http://*/*` + `https://*/*`) do NOT qualify, so every tier-3 turn silently failed
  capture with "Either the '<all_urls>' or 'activeTab' permission is required." and
  shipped text-only context while the UI implied pixels were attached. The manifest now
  declares `<all_urls>`.
- **Honest failure surfacing**: a failed or skipped capture on a tier-3 turn is recorded
  in `pageContext.screenshotError` (vision-gate skip, disabled setting, or the capture
  error itself). The 📷 Screenshot pill on the user bubble now renders only when the
  image actually rode the turn; otherwise an inline system warning explains what
  happened instead of silently degrading to text-only.

### Fixed — follow-up context (token optimization)
- **Send-once tab excerpts**: referenced-tab manifests re-sent their 500-char
  excerpt on EVERY turn for unchanged pages. Tabs already sent at the same
  url+title now ride as a pointer-only manifest line ("already provided
  above") — the T-ref stays alive for `read_tab` escalation while the excerpt
  rides Zo's conversation threading. Dedup state persists per chat
  (`tabManifestSent` in the session context state); the prompt inspector
  preview mirrors it, so preview and send can't diverge.
- **No-thread re-attach guard**: same-page follow-up dedup trusted
  `conversation_id` threading even when the thread was never established
  (retry after a stream that died before the conversation_id echo → a fresh
  Zo thread holds nothing). `decideTurn` now takes `hasThread`; without a
  thread, action turns re-attach full context.
- **Single-chunk streams rendered empty bubbles**: a stream whose whole answer
  arrived in the PartStart event created the live bubble with no streaming
  span, and STREAM_DONE's markdown replace skipped it. Now rendered.
- **Wrong mode chip after `!mode` bangs**: the STREAM_DONE footer resolved the
  active Mode instead of the turn's (bang-overridden) mode.

### Added — settings + chat-list usability
- **Settings tabbed UI** — the section-nav chips became real tabs
  (Connection / Model & Persona / Prompts / Features / Actions / About): one
  pane visible at a time, no page-long scroll. The last tab persists across
  visits; `#card-*` deep links still land on the right pane (hash clicks
  included); Save stays visible below the panes.
- **Token Show/Hide** — reveal button on the access-token field.
- **Fixed status toast** — Save feedback used to render at the very bottom of
  the page, invisible from the Save button; now a fixed toast.
- **Unsaved-changes marker** — editing flags both Save buttons with a •
  (autosave controls excluded); clears on save.
- **Runtime version** — the About card reads the version from the live
  manifest (was hardcoded "v0.0.1"); repo links repointed to LogicIncZo.
- **Chat-list preview snippets** — each history card shows a one-line preview
  of the conversation's opening ask (first user message, collapsed).
- **Search highlighting** — history search matches are `<mark>`-highlighted
  in titles and snippets.

### Fixed — vision gate never matched the live catalog (#25 follow-up)
- **`lib/vision.js#findModelEntry` now matches `value`-keyed entries** —
  `/models/catalog` keys models on `value` (e.g. `zo:openai/gpt-5.6-sol`) and
  carries no `model_name`, so the vision gate previously never matched any
  entry and always fell back to 'unknown' (capturing regardless). Also
  `visionModelSuggestion` now reports the `value` identifier when
  `model_name` is absent.
- **`visual-describe` prompt eval actually tests the screenshot now** — the
  case set `ctx.screenshot` instead of `ctx.screenshotDataUrl`, so the
  `## Screenshot` section never rendered; cache refreshed against a live run.

### Verified — screenshot transport reaches vision models (#25 live probe)
- **The tier-3 screenshot pipeline is confirmed working end-to-end**: the
  markdown data-URL embed inside the string-only `/zo/ask` `input` is
  extracted by Zo's backend and passed to vision models. Live probe
  (`tests/test-prompts/probe-vision.ts`) with shape/color fixtures at
  26KB–589KB (up to 825K chars of base64): models named all shapes/colors and
  contradicted conflicting text context; no size ceiling found. API facts
  recorded in `extension/AGENTS.md`; findings in BACKLOG #25 and the
  2026-08-29 vision-transport design spec. (test(vision): live probe proves the screenshot embed transport works (#25))

## [v0.2.0] - 2026-08-28

Form filling (#26) — the co-browse contract: **Zo fills, you review and
submit.** Everything in this release was driven against live target forms
(a Typeform application, a RoboForm 30-field test page) rather than invented
fixtures, so "any form" is the actual test bar.

### Added — batch fill_form + confirm-before-fill (#26)
- **`fill_form {values:[{target,value}]}`** — one action, N fields, resolved
  by human-facing cues (label text → aria-label/labelledby → placeholder →
  name/id → optional CSS selector passthrough) in the content script and the
  executeScript fallback; one timeline card with per-field ✓/✗.
- **Two-phase sensitivity gate** — before any fill batch executes, the
  background re-captures the LIVE form (`get_form` shape) and runs
  `lib/formfill.js#isSensitiveForm` (password/card/CVV/expiry/identity fields
  or login/checkout/payment/account URLs; never the model's self-assessment).
  Sensitive → the fill **parks** behind an editable review card: one row per
  field, secret rows "left for you 🔑" with proposed values never round-tripped
  (stripped again on confirm), user edits values, then Fill / Cancel. Benign
  forms execute immediately; a batch-level pre-flight keeps it to one capture
  and one card per page regardless of how many fill actions the model emits.
- **Submit backstop** — on pages the gate flags, clicks on a form's
  submit/pay control are refused (armed for click-only batches too); the
  prompt rules say the same thing: fill, then `done` — never auto-submit on
  ANY form, not just sensitive ones.
- **Normal responses for action turns** — the raw action-JSON envelope never
  renders as chat prose: while streaming, a "_Preparing actions…_" placeholder
  shows (guard now tests the accumulated stream text, so multi-delta envelopes
  can't leak chunk-by-chunk); at completion the bubble renders Zo's `done`
  response as normal markdown above the action timeline.

### Added — works on builder-style forms (the "any form" round)
- **Question-aware capture**: every captured field carries its question text
  (`formFields[].question`) on all three capture paths — explicit label/aria
  first, then the title-above-field convention live-probed on Typeform (plain
  div, input wrapper's previous sibling). `compactForm` renders it into the
  prompt and the `get_form` pull: `[input#uuid type=text "Type your answer
  here..."] — First name*`.
- **Question-scoped resolution** (`resolveByQuestion`): fill targets match
  question text (normalized: case, whitespace, trailing `*`/`:`) and resolve
  to the field under that title — forms where every input shares one
  placeholder and carries no label/name now fill correctly.
- **Viewport preference** (`pickVisible`): equal cues resolve to the field the
  user can see — the current section of a one-question-per-screen form.
- **Section-by-section pacing**: on multi-screen forms Zo fills only the
  visible section per turn and stops; the user reviews, advances themselves,
  and asks Zo to continue.
- **Select fills by visible option text**: Zo sends "Visa (Preferred)"; the
  executors fall back to text matching when the value attribute doesn't match.

### Fixed — live-form hardening
- Playwright-style `:has-text()`/`:text()` selectors in click actions resolve
  by button/link text instead of throwing `querySelector` SyntaxErrors.
- Zo's occasionally-invalid action JSON (unescaped double quotes inside CSS
  attribute selectors — `input[name="\30 x"]`) is repaired in a parse
  fallback instead of degrading the whole envelope to plain-text chat.
- Key-first action shapes (`{"fill":{...}}`) normalize alongside `type`-first.
- Secrets proposed by the model despite the prompt rule are stripped from the
  confirmed batch (live-observed; the review card's "left for you" is now
  enforced, not just displayed).
- **After a fill, Zo never clicks ANY action button** (submit/OK/Next/
  Continue/Create… — every page, not just sensitive ones): prompt rule plus a
  hard per-page backstop that blocks button-ish clicks on the last-filled page
  (links stay clickable; the block clears on navigation). The tab-strip
  Open-all race (a stale tabs snapshot could repaint mid-open under load) is
  fixed with a sequence guard on the tab query.

### Docs / planning
- 0.2.0 planning suite: competitive analysis (Comet/Dia/Operator/Fellou/
  Atlas), design specs + implementation plans for #26 form-fill, #19
  multi-tab contexts, #10 cross-tab actions, #29 page monitoring.

### Tests / QA
- **Suite: 891 tests / 0 fail (39 files, 2356 expect calls) + 24 Playwright
  E2E tests across 14 spec files (2 demo-gated).** New e2e coverage:
  sensitive-checkout review card (park → edit → confirm, secrets untouched),
  builder-style any-form (question targeting + pacing), RoboForm-class
  classic form (digit-leading names, broken JSON repair, gate → review →
  fill → select-by-text → no submit), and multi-delta envelope streaming
  (normal prose response, zero JSON in chat).
- Demo recordings: `demo-fill-form` (review card → edit → confirm, panel +
  page stitched) joins `demo-open-all` (both `ZO_DEMO=1`-gated).

## [v0.1.0] - 2026-08-19

First minor bump: everything since v0.0.2 — chat tabs, cold-start research
with "Open all", the context-on-demand pull protocol, vision-gated
screenshots, composer reference pickers, and a hardened streaming failure path.

### Fixed — server-side stream failures now surface the real error
- **`failed` terminal event** (live-verified 2026-08-19): when a Zo run fails
  server-side (e.g. "Unknown model: …"), the API returns **HTTP 200 + SSE**
  and terminates with `event: failed` `{status, error, error_type,
  failure_kind}` — an event the stream loop didn't handle. The error payload
  was dropped and the turn finished empty ("Zo returned an empty response…").
  Both `failed` and a `completed` payload reporting `status:"failed"` now
  surface as a proper error card with the real server message + Retry.
- The empty-response hint previously pointed at a console log that didn't
  exist; it now lists the SSE events actually received (from the
  stream-shape diagnostic) and the real log tag.

### Tests / QA
- `e2e/09-open-all.spec.ts` — the #27 link-chips + "Open all" flow verified
  end-to-end in real Chromium (card contract, first-tab-foreground open,
  opened tabs auto-referenced `(3/4)` in the strip, single-chip foreground
  open), plus a `ZO_DEMO=1`-gated demo-recording spec producing
  `demo/open-all-demo.mp4`.
- CI: Playwright browser binaries cached (`actions/cache` keyed on
  `bun.lock`) — cold install 2m10s → ~15s on hit; the e2e job no longer runs
  duplicate push+PR events (PRs into `main`/`dev`, protected-branch pushes,
  and manual dispatch only); 15-min job timeout guard.
- **Suite: 855 tests / 0 fail (37 files, 2234 expect calls) + 19 Playwright
  E2E tests across 10 spec files (1 demo-gated).**

### Added — #28 Composer reference pickers: `/` skills + `%` Zo files

- **`/` skills picker** — typing `/` at a token start opens a filterable popup
  of your Zo skills, enumerated from `/home/workspace/Skills` over Zo's MCP
  server (`api.zo.computer/mcp`, the same saved token). Each skill folder's
  `SKILL.md` head supplies the label + description. Selecting arms a ⚡ chip;
  on send, a `## Skills to Run` prompt section tells Zo to read each skill's
  SKILL.md server-side and run it as part of the turn.
- **`%` files picker** — typing `%` opens a workspace browser (dirs navigate,
  `⬆ ..` climbs, files attach) backed by validated `ls -1F` MCP calls.
  Picked files ride as a paths-only `## Referenced Files` manifest; Zo
  resolves content with its own file tools.
- **Send-once chips** — picked skills/files render as chips above the
  composer and as mention pills on the sent message; they attach to exactly
  one turn, then clear (a skill is an invocation, not a sticky setting).
  Both sections preview live in the prompt inspector.
- **`lib/mcp.js` + `lib/pickers.js`** — pure MCP JSON-RPC envelope/response
  parsing and picker logic (path confinement to `/home/workspace` with
  traversal rejection before any request, single-quote shell hardening,
  Python-repr `CmdResult` parsing between `__ZO_BEGIN__`/`__ZO_END__`
  markers, SKILL.md frontmatter parsing). Two new message types:
  `LIST_SKILLS` (5-min cache) and `LIST_WORKSPACE_DIR` (60-s per-path cache).
- **MCP facts** (live-verified): server `zo-tools v1.0.0`, 96 tools,
  initialize → `mcp-session-id` header → tools/call; `list_directory`
  recurses + truncates at 1000 entries, so the pickers use `bash` with
  deterministic commands instead.

### Tests (#28)
- `tests/pickers.test.ts` (34) + `tests/schemas/pickers.ts`; integration
  `tests/integration/mcp-flow.test.ts` (session handshake, caching, traversal
  rejection, prompt threading); e2e `e2e/08-pickers.spec.ts` + a mock `/mcp`
  route in `e2e/mock-zo/server.mjs`.
- **Suite: 853 tests / 0 fail (37 files, 2228 expect calls) + 17 Playwright E2E specs.**

### Added — #24 Context-on-demand (pull protocol)

- **Three new context-only actions** — `read_page`, `get_dom`, `get_form`. When
  Zo needs the complete version of the current page's context (full page text
  ~12k chars, the complete interactive-element map, or every form field), it
  emits a pull action instead of guessing from the budget-sliced prompt
  excerpt. The extension captures the requested context and auto-sends it back
  into the conversation as a `## Auto-fetched:` follow-up turn, then Zo continues
  with it. All inside the same stream, before STREAM_DONE.
- **`lib/pull.js`** — the generalized pull mechanism: `extractPullRequests()`,
  `buildPullFollowUp()` (with compact `read_page` / `get_dom` / `get_form`
  serializers + render caps), `pullHash()` (send-once per `kind:page-hash` —
  re-asking an unchanged page returns "already provided above"), and
  `pullTier()`/`pullCaptureOpts()` (capture-shape hints threaded through
  `getActiveTabContext` → `CAPTURE_CONTEXT`).
- **`finishStreamWithPullLoop`** — generalizes the `read_tab` follow-up loop to
  all four pull kinds. Shares the same 3-cycle budget (`MAX_PULL_CYCLES` =
  `MAX_READ_TAB_CYCLES`) so a single user turn can mix reads and pulls without
  runaway round-trips. A tool-trace card (`emitPullTrace` on `STREAM_TOOL`)
  renders the pull in the live bubble.
- **`CONTEXT_ACTION_NAMES` + `isContextAction`** — single source of truth for
  "context-only, never reaches `executeDomAction`". Applied at every executor
  gate (background `EXECUTE_ACTIONS`, sidepanel `STREAM_DONE` + pending-actions
  filter). This also closes a latent bug where a canonical `{type:'read_tab',
  ref:'T1'}` from Zo was silently dropped by `normalizeActions` (it survived
  only in key-first form).

### Changed
- **Capture caps respond to pull hints** — `captureContext(tier, {pull})` and
  `getActiveTabContext(tabId, tier, modeId, {pull})` raise the text budget
  (`read_page`) and element caps (`get_dom`, `get_form`) only on demand;
  normal prompt capture keeps its 30-field / 50-clickable / 8k-char budget.

### Tests
- `tests/pull.test.ts` (16 tests) + `tests/schemas/pull.ts` (protocol schemas
  for `PullRequest`, `FollowUp`, `PullCapture`). Updated
  `tests/schemas/actions.ts` with `ReadPageAction` / `GetDomAction` /
  `GetFormAction` (now 11 action types). Integration: a full
  sidepanel↔background↔content round-trip asserts the loop fires inside the
  stream and `get_form` never reaches the DOM executor. E2E: `e2e/07-pull.spec.ts`
  runs the round-trip in a real Chromium against the mock Zo server.
- **Suite: 814 tests / 0 fail (35 files, 2105 expect calls) + 16 Playwright E2E specs.**

### Added — #25 Vision-gated screenshots

- **`lib/vision.js`** — the vision gate: tier-3 screenshot capture now checks
  `/models/catalog`'s `supports_images` for the selected model. A known
  non-vision model skips the `captureVisibleTab` round-trip and the base64
  data-URL prompt bloat (pure token waste); unknown support keeps capturing
  (backward-compatible — tier 3 worked before this gate existed). Pure
  functions: `findModelEntry`, `modelVisionSupport`, `shouldCaptureScreenshot`,
  `catalogIsStale` (5-min TTL), `visionModelSuggestion`.
- **`fetchModelCatalog()` + `GET_VISION_CATALOG`** — the background fetches the
  no-auth model catalog, caches it for 5 min (in-flight dedup), and serves it
  to the sidepanel for the suggestion UI.
- **Visual-mode suggestion** — picking Visual mode with a known non-vision
  model surfaces a system message suggesting a vision-capable model from the
  catalog (or a warning when none exists).
- **Mode hot-reload fix** — the sidepanel now syncs `activeModeId` when
  `zoActiveMode` changes in storage (another tab's mode change previously
  didn't reflect until reload).

### Tests (#25)
- `tests/vision.test.ts` (21 unit tests) + 2 integration round-trips
  (gate suppresses capture for `supports_images:false`; captures for `:true`).
- Mock Zo server serves `/models/catalog` with `supports_images` per model.
- **Suite: 814 tests / 0 fail (35 files, 2105 expect calls) + 16 Playwright E2E specs.**

### Added — #27 Cold-start + research → "Open all" tabs
- **Blank/new-tab pages skip page context entirely** — asking Zo from
  `chrome://newtab` no longer attaches the CDP debugger (no debug banner),
  no longer renders a `## Page — URL: chrome://newtab/` prompt section, and
  no longer hard-blocks the send when capture fails. Every turn on a blank
  tab is a clean cold start (`isBlankPage`/`pageBlank`).
- **Link-chips card + `Open all (N)`** — a prose answer containing ≥2 unique
  http(s) links renders a `🔗 N links` card under the assistant bubble (one
  host-labelled chip per URL, cap 10). `Open all` opens the first link in
  the foreground and the rest in background tabs, then auto-adds every
  opened tab to the active chat's referenced-tabs strip — so `read_tab`
  follow-ups on Zo's own sources work in one click.

### Added — Chat tabs + chat management
- **Chat tab bar** — several conversations open at once in the sidepanel
  (≤8, LRU eviction), ✕/middle-click close with a last-tab guard, and a
  pulsing dot marks a backgrounded chat that is still streaming.
- **Per-chat Zo threads** — each conversation carries its own
  `zoThreadId`; the ambient thread stays for context-menu/omnibox callers.
- **Streams survive tab switches** — chunks for a backgrounded chat
  accumulate into its own conversation; its actions park as
  `pendingActions` (never auto-run against a page you aren't watching) and
  restore when you switch back.
- **History view** — list/switch/delete conversations with live search and
  inline rename (✎).

## [v0.0.2] - 2026-08-10

Stable release: streaming stability + conversation-experience work promoted
from `dev` (PR #18) with the VitePress docs site (PR #19). Suite: **534 tests /
0 fail** (24 files, 1381 expect calls).

### Added
- **Repo maintenance rules + git-flow model** — formalized a `dev` (integration)
  → `main` (release) branching model with branch protection on both: no direct
  pushes, CI must be green to merge. CI now gates PRs into `dev` as well as
  `main`. Feature/fix/chore branches flow into `dev`, which promotes to `main`
  via PR. Releases remain deliberate (`git tag vX.Y.Z` triggers `release.yml`).
  Documented in `CONTRIBUTING.md` § "Branching model" and `AGENTS.md`.
- **Thinking/reasoning bubble** — `reasoning` returned by Zo surfaces as a
  collapsible "💭 Thinking" bubble above the assistant message, persisted with the
  message and re-rendered from history. (no-op when the backend sends none)
- **zo.computer-style chat UI** — read-only modes (`ask`/`research`/`summarize`/
  `extract`/`visual`) stream **plain markdown** instead of forcing the
  `{reasoning,actions}` JSON envelope, so thinking and answer render as separate
  blocks (fixes the raw-JSON-in-chat bug). Only `cobrowse` keeps the JSON action
  protocol.
- **Inline grouped action timeline** — DOM actions render as a grouped, sticky
  timeline with per-action status (pending → running → done).
- **Reset-to-defaults** in the options page (clears sync + local config).
- **Mode system unification** — `ACTION_SCHEMA_COMPACT` requests only
  `{"actions":[...]}`; lite vs full context tiers stay consistent.
- **Loop-engineering tooling** — `bun run verify` (tests + release checks +
  per-entry transpile) and a committed **hard-gate pre-commit hook** (`bun run
  setup-hooks` to install; `git commit --no-verify` to bypass).
- **CI/CD backbone** — CI now runs on every branch push + PR to `main` (tests,
  transpile check, release checks, package artifact); a dormant tag-triggered
  `Release` workflow is ready to publish `v*` releases with the extension zip.

### Changed
- Streaming path hardened end-to-end: `sessionId` echoed on every `STREAM_*`
  message, stale-port `safePost()` no-throw, retries gated to transient errors
  (`isRetriableStreamError`), 60s thinking-indicator liveness timeout, no silent
  `fullText` clobbering, `STREAM_DONE` normalized to canonical `responseText`.
- Top region of the panel is sticky — only `#messages` scrolls.
- Removed dead duplicate `sendQuery`; action loop snapshots pending actions
  against the Skip race.

### Fixed
- **P0**: `addSystemMessage` XSS + markdown bypass + DOM thrash; context-menu
  crash (`pageContext` ReferenceError); Lite persona dropdown permanently empty;
  `enabledMenus` key mismatch hiding "Fill this field".
- **P1**: streaming port disconnect lifecycle, late-DONE cross-query rendering,
  `enabledMenus` not loaded on service-worker startup, missing `navigate`/`done`
  cases in content.js, wrong keyboard-shortcut docs (options.html).
- **P2**: `fullText` overwritten by final payload, `captureVisibleTab`
  undefined window, NAVIGATE undefined tabId, `testConnection` casing,
  hardcoded API hosts, orphan storage keys, sandbox `'unsafe-eval'` CSP,
  `zoTtsRate` stored as string.
- **P3**: `addMessage('bot')` markdown bypass, unstyled action timeline/DuckDB
  tables, badge showing `undefined` persona, dead action handler, uncaught
  `storage.session.set` promise.
- Persisted history that showed raw JSON blobs is healed on load; key-first
  actions are normalized so reasoning bubbles + done text render.

### Tests / QA
- Suite grown from 81 → **534 tests / 0 fail** (24 files, 1381 expect calls).
- New test files: `action-timeline`, `normalize-actions`, `css-layout`,
  `sse-parsing`, `strict-module`, plus options/reset and shortcut-docs coverage.
- Full P0–P3 audit round closed — see `QA_REPORT.md` for the remediation log.

---
*Pre-tag history (initial MV3 extension + first-round features: side panel,
context menu, keyboard shortcuts, bang commands, screenshots, DuckDB, skills,
automations, save-page, onboarding, presets, themes, omnibox, relay) is inline
in the git history; versioned sections begin at the first tagged release.*

[v0.0.2]: https://github.com/CCAgentOrg/zo-cobrowse/compare/v0.0.1-alpha...v0.0.2
