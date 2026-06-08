# BurjX KYC Onboarding

Senior Mobile Engineer take-home assessment — a **frontend-only** Expo React Native KYC onboarding wizard for a crypto exchange.

There is **no backend**, **no HTTP layer**, and **no API keys**. Remote KYC behavior is simulated entirely in-process via a deterministic fake service. Local persistence uses **AsyncStorage only to simulate draft resume** across app reloads.

---

## 1. Project overview

This app implements a multi-step KYC onboarding flow:

`personal_info` → `address` → `document` → `review` → `status`

Users can:

- Fill and validate form fields step by step
- Auto-save drafts locally and to the fake service (debounced)
- Submit for review and poll for status updates
- Resume after reload with conflict detection between local draft and remote state
- Retry failed save, submit, or poll operations
- Navigate back to required fields when the service returns `requires_more_info`

The goal is to demonstrate mobile architecture, state management, offline-friendly draft handling, bounded async behavior, and testability — not production KYC compliance.

---

## 2. Tech stack

| Technology | Version | Role |
|------------|---------|------|
| [Expo](https://expo.dev) | SDK 56 | App runtime and tooling |
| React Native | 0.85 | UI framework |
| React | 19.2 | UI library |
| TypeScript | 6.0 | Type safety across all layers |
| AsyncStorage | 3.x | Simulated local draft persistence |
| Jest + jest-expo | 29 / 56 | Unit and integration tests |
| @testing-library/react-native | 14 | Test utilities |

---

## 3. Setup instructions

**Prerequisites**

- Node.js 18+ (LTS recommended)
- npm 9+
- Expo Go on a physical device, or Xcode / Android Studio for simulators

**Install dependencies**

```bash
git clone <repository-url>
cd burjx-kyc-onboarding
npm install
```

No environment variables, API keys, or external services are required.

---

## 4. Run app

```bash
npm start
```

Then:

- Press `i` for iOS Simulator
- Press `a` for Android Emulator
- Scan the QR code with Expo Go on a physical device

Platform shortcuts:

```bash
npm run ios
npm run android
npm run web
```

---

## 5. Run tests

```bash
npm test
```

Watch mode:

```bash
npm run test:watch
```

The suite covers domain logic, reducers, adapters, bootstrap, persistence guards, and integration paths. **143 tests** at time of writing.

---

## 6. Architecture overview

Clean architecture with unidirectional dependencies:

```
presentation → application → domain
application → adapters
adapters → ports (interfaces)
```

```mermaid
flowchart TB
  subgraph presentation [Presentation]
    Screens[Step screens]
    VM[View model mapper]
    Components[Dumb components]
  end

  subgraph application [Application]
    Hook[useKycFlow]
    Reducer[kycReducer]
    Bootstrap[bootstrapKyc]
    Persist[persistKycDraft]
    Poll[pollingRunner]
  end

  subgraph domain [Domain — pure TypeScript]
    Validation[validators]
    StateMachine[state machine + conflict resolution]
    Checksum[checksums]
  end

  subgraph adapters [Adapters]
    FakeSvc[fakeKycService — in-memory]
    LocalStore[localDraftStorage — AsyncStorage]
    Clock[systemClock]
  end

  Screens --> Hook
  Hook --> Reducer
  Hook --> Bootstrap
  Hook --> Persist
  Hook --> Poll
  Reducer --> StateMachine
  Reducer --> Validation
  Bootstrap --> FakeSvc
  Bootstrap --> LocalStore
  Persist --> FakeSvc
  Persist --> LocalStore
  VM --> Screens
```

**Layer responsibilities**

| Layer | Responsibility |
|-------|----------------|
| **presentation/** | Thin screens, reusable UI components, view-model mapping. No business rules. |
| **application/** | `useKycFlow` orchestration, `kycReducer`, bootstrap, debounced save, bounded polling, retry. |
| **domain/** | Pure TypeScript: validation, status transitions, conflict rules, step navigation, checksums. |
| **ports/** | Interfaces (`IKycService`, `IClock`) decoupling application from infrastructure. |
| **adapters/** | AsyncStorage draft storage, in-memory fake KYC service, system clock. |

Entry point: `App.tsx` → `useKycFlow()` → `KycOnboardingScreen`.

---

## 7. Folder structure

```
burjx-kyc-onboarding/
├── App.tsx                          # App entry
├── index.ts
├── src/
│   ├── domain/                      # Pure business logic
│   │   ├── types/kyc.ts             # Core types and status model
│   │   ├── stateMachine.ts          # Transitions, conflict resolution, routing
│   │   ├── conflict.ts              # Conflict detection and snapshot merge
│   │   ├── checksum.ts              # Draft/service checksum helpers
│   │   ├── status.ts                # Effective status helpers
│   │   ├── steps.ts                 # Step ordering
│   │   └── validation/              # Per-step field validators
│   ├── ports/                       # Interface contracts
│   │   ├── kycService.ts
│   │   └── clock.ts
│   ├── adapters/                    # Infrastructure implementations
│   │   ├── fakeKycService.ts        # In-memory deterministic KYC simulator
│   │   ├── fakeKycServiceError.ts
│   │   ├── localDraftStorage.ts     # AsyncStorage draft envelope
│   │   └── systemClock.ts
│   ├── application/                 # Use cases and orchestration
│   │   ├── useKycFlow.ts            # Main hook — bootstrap, save, submit, poll, retry
│   │   ├── kycUi/                   # Reducer, actions, UI state
│   │   ├── bootstrapKyc.ts          # Load local + remote, resolve conflicts
│   │   ├── persistKycDraft.ts       # Guarded draft persistence
│   │   ├── pollingRunner.ts         # Bounded poll loop
│   │   ├── pollConfig.ts
│   │   ├── kycMappers.ts            # Draft ↔ application mapping
│   │   └── draftMutations.ts
│   ├── presentation/
│   │   ├── screens/                 # PersonalInfo, Address, Document, Review, Status
│   │   ├── components/              # Field, AppButton, ConflictModal, SyncStatusBanner, …
│   │   ├── viewModels/              # mapKycViewModel
│   │   └── utils/                   # maskSensitive
│   └── utils/
│       ├── safeError.ts             # Error mapping + PII redaction for logs
│       └── logger.ts                # Dev-only operational logging
└── __tests__/                       # Domain, application, adapter, integration tests
    ├── domain/
    ├── application/
    ├── adapters/
    ├── utils/
    └── fixtures/
```

---

## 8. State model

State is managed with `useReducer` via `kycReducer` and orchestrated by `useKycFlow`.

**`KycUiState`** holds:

| Field | Purpose |
|-------|---------|
| `draft` | Editable form data, current step, fields needing attention, checksum |
| `application` | Remote submission snapshot from the fake service (status, required fields, terminal outcomes) |
| `bootstrapped` / `loading` | Bootstrap lifecycle |
| `saving` / `submitting` / `polling` | Async operation flags |
| `error` | Last user-visible error (save, submit, poll, hydrate) |
| `fieldErrors` | Per-field validation messages |
| `conflict` | Active draft vs service divergence requiring user choice |

**Status lifecycle** (enforced by `assertTransition` on sync):

```
not_started → draft → submitted → approved
                              → rejected
                              → requires_more_info → draft → submitted
```

Screens read a **view model** (`mapKycViewModel`) — they never branch on raw domain rules directly.

---

## 9. Local draft vs fake service conflict strategy

Two authorities coexist:

| Authority | Storage | Owns |
|-----------|---------|------|
| **Local draft** | AsyncStorage (`localDraftStorage`) | Form fields, wizard step, resume metadata |
| **Fake service** | In-memory module state (`fakeKycService`) | Submission status, `requiredFields`, terminal outcomes |

On launch, `bootstrapKyc()`:

1. Fetches the fake service application
2. Loads the local draft envelope (if any)
3. Runs `resolveKycConflict()` using checksum comparison and `updatedAt` timestamps
4. Routes to the correct step

**Resolution rules**

| Scenario | Behavior |
|----------|----------|
| `requires_more_info` | Auto-route to first required field — no modal |
| `submitted` / `approved` / `rejected` + divergent local draft | Conflict modal — user chooses **Keep local** or **Use server** |
| Editable `draft` states | Newer `updatedAt` wins; auto-merge when unambiguous |
| Stale local terminal draft + fresh `not_started` service (e.g. after dev reload) | Local draft discarded — prevents ghost submitted state |

**Write guards**

Draft persistence (`persistKycDraft`) **does not write** to the fake service when status is `submitted`, `approved`, or `rejected`. This prevents local edits from overwriting authoritative remote state.

> **Production note:** AsyncStorage here simulates offline draft resume only. A real app would treat the **server as the source of truth** after submit, with encrypted on-device storage for in-progress drafts.

---

## 10. Fake service deterministic behavior

`fakeKycService` is an in-memory simulator with configurable delay. Outcomes are **fully deterministic** — no `Math.random`, no flaky network.

**Document number test tokens** (primary):

| Token | Outcome |
|-------|---------|
| `APPROVE123` | `submitted` → `approved` on first poll |
| `REJECT123` | `submitted` → `rejected` on first poll (`DOC_UNREADABLE`) |
| `MOREINFO123` | `submitted` → `requires_more_info` on first poll |
| `FAIL123` | Submit throws `NETWORK_ERROR` (retryable) |
| *(default)* | `submitted` → `approved` after **3** polls |

**Legacy legal name suffix tokens** (still supported):

| Suffix | Effect |
|--------|--------|
| `+approved@test` | Approved on first poll |
| `+rejected@test` | Rejected on first poll |
| `+moreinfo@test` | Requires more info on first poll |
| `+submitfail@test` | Submit failure |
| `+servicefail@test` | Save/fetch unavailable (`SERVICE_UNAVAILABLE`) |
| `+pollfail@test` | Poll failure |

Service operations (`fetch`, `save`, `submit`, `poll`) include a simulated delay (300ms default, 0ms in tests).

---

## 11. Validation strategy

Validation lives in `src/domain/validation/` — pure functions with no React or I/O dependencies.

- **Per-step validation** via `validateStep(step, draft, requiredFields?)`
- **Advance guard** — `nextStep` and `submitApplication` block until the current step passes
- **Conditional required fields** — when status is `requires_more_info`, only `application.requiredFields` are enforced
- **Review-step validation** — all fields validated before submit

Rules include required field checks, minimum legal name length (2), minimum document number length (4), and document type selection.

Validation errors are stored in `fieldErrors` and surfaced per field in the UI. Validation failures are not retryable; network/service failures are.

---

## 12. Polling strategy

After submit, when status is `submitted`, a **bounded** polling loop starts:

| Parameter | Value |
|-----------|-------|
| Max attempts | **5** |
| Interval | **800ms** fixed |
| Stop conditions | `approved`, `rejected`, `requires_more_info`, unmount, error, exhaustion |
| Retry | Manual via sync banner after `POLL_FAILED` or `POLL_EXHAUSTED` |

Implementation: `pollingRunner.ts` with generation tokens to cancel stale timers on unmount or restart.

There is **no unbounded polling** — the loop always terminates.

---

## 13. Testing strategy

Tests favor **fast, deterministic** coverage of business logic over brittle UI snapshots.

| Area | What's tested |
|------|---------------|
| `__tests__/domain/` | Validation rules, status transitions, conflict detection, `resolveKycConflict`, navigation |
| `__tests__/application/` | Reducer transitions, bootstrap routing, persistence guards, save flow integration |
| `__tests__/adapters/` | Fake service outcomes (all tokens), bounded polling runner, AsyncStorage envelope |
| `__tests__/utils/` | Error code mapping, PII redaction |

**Approach**

- Domain and reducer tests are the primary safety net
- Adapters tested with zero delay configuration
- Integration tests cover bootstrap → edit → persist without rendering screens
- Presentation screens are thin; behavior is verified through the application and domain layers

```bash
npm test          # full suite
npm run test:watch
```

---

## 14. AI usage summary

AI tooling (Cursor) was used as a **design and implementation accelerator** throughout this assessment. It was most useful for:

- Scaffolding the layered folder structure and port/adapter boundaries
- Drafting the reducer action matrix and state machine transition table
- Generating initial test matrices and fixture patterns
- Iterating on README structure and architecture documentation
- Reviewing the codebase against senior-engineer criteria (conflict guards, polling bounds, separation of concerns)

All AI-generated output was **read, edited, and validated** against requirements before inclusion. Tests were run after each significant change.

---

## 15. Accepted AI output

| Area | What was accepted |
|------|-------------------|
| Architecture | Clean architecture with `presentation → application → domain` and ports/adapters |
| State management | `useReducer` + `useKycFlow` hook for testable transitions |
| Conflict model | Checksum-based detection with authoritative service statuses |
| Fake service | Deterministic token-driven outcomes for demo and test stability |
| Polling | Bounded runner with generation-based cancellation |
| Security scaffolding | PII redaction utility, masked review fields, safe user-facing errors |
| Test structure | Domain-first tests with fixtures and adapter mocks |
| Documentation | README sections, mermaid diagram, tradeoff tables |

---

## 16. Rejected AI output

| Proposal | Why it was rejected |
|----------|---------------------|
| Dual onboarding stacks (`useKycOnboarding` + `useKycFlow`) | Duplicated state paths, harder to test and maintain — legacy stack removed |
| Unbounded / exponential backoff polling | Risk of runaway timers — replaced with fixed 5-attempt cap |
| Logging draft field values for debugging | PII risk — replaced with `redactForLog` and dev-only operational events |
| UI-layer routing for `requires_more_info` | Business logic in screens — moved to `useKycFlow` / domain |
| Persisting drafts when service is `submitted`/`approved`/`rejected` | Local overwrite of authoritative state — guarded in `persistKycDraft` |
| Random fake service outcomes | Flaky demos and tests — replaced with document token determinism |
| Over-abstracted effect runner / DI container | Unnecessary complexity for assessment scope — kept hook orchestration simple |

---

## 17. Security and reliability considerations

**Security**

- **No intentional sensitive KYC logging** — `logger.ts` only emits redacted operational metadata in `__DEV__`; known PII keys are stripped via `redactForLog`
- **Masked review screen** — legal name, DOB, address, and document number are partially masked before display
- **Safe error messages** — user-facing copy never echoes submitted field values
- **AsyncStorage is not encrypted** — acceptable for this simulated assessment only; production would require Expo SecureStore / platform keychain
- **No secrets in repo** — no API keys, tokens, or backend credentials

**Reliability**

- Debounced save (500ms) with in-flight queueing to prevent overlapping writes
- Retry paths for save, submit, and poll failures
- Bootstrap clears stale terminal local drafts when the in-memory service resets
- `ensureKycServiceApplication` re-syncs in-memory state after hot reload
- Status transitions validated at sync boundaries via `assertTransition`
- Polling stops on unmount and does not exceed max attempts

---

## 18. Assumptions

- Single user per device; no authentication or session management
- No real document capture — typed fields only (no camera, OCR, or file upload)
- Fake in-memory KYC service — no network, no HTTP, no API keys
- English-only UI copy
- Expo SDK 56 targeting iOS, Android, and web
- Reviewer runs via Expo Go or simulator — no custom native modules required
- AsyncStorage simulates draft resume; it is not a production persistence layer

---

## 19. Known tradeoffs

| Choice | Benefit | Cost |
|--------|---------|------|
| `useReducer` + `useKycFlow` | Testable transitions without mocking React | Hook owns async side effects |
| Checksum conflict detection | Simple, deterministic, easy to test | No field-level merge — all-or-nothing |
| Single screen router (`KycOnboardingScreen`) | Simpler resume, polling, and conflict handling | No per-step deep links or stack navigation |
| Bounded polling + manual retry | No runaway timers or battery drain | User must retry if all 5 attempts exhaust |
| AsyncStorage for drafts | Fast to implement, survives reload | Not suitable for sensitive production PII |
| In-memory fake service | Fully offline, deterministic tests | Does not exercise real network failure modes |
| Thin presentation layer | Clear separation of concerns | Less UI/integration test coverage |

---

## 20. What I would challenge before production merge

These are the items I would raise in a production PR review:

1. **Storage** — Replace AsyncStorage with encrypted storage (SecureStore / Keychain) and define retention/TTL policies for draft data.
2. **Source of truth** — Server-owned KYC state after submit; local draft is a cache only. Add idempotent save/submit with server revision tokens.
3. **Real API integration** — Replace `fakeKycService` with a proper HTTP client: timeouts, cancellation, structured error taxonomy, and certificate pinning.
4. **Authentication** — Tie KYC applications to authenticated user sessions; prevent cross-user draft leakage on shared devices.
5. **Document capture** — Real ID upload, image compression, malware scanning, and secure upload pipelines.
6. **Conflict resolution** — Field-level merge or server-wins policy instead of checksum-level all-or-nothing choice.
7. **Observability** — Structured analytics and crash reporting with strict PII scrubbing policies (not just dev redaction).
8. **Accessibility** — Screen reader labels, focus management, error announcement, and dynamic type support audit.
9. **Compliance** — Legal review of data retention, right-to-erasure, jurisdiction-specific KYC field requirements.
10. **`keep_draft` on terminal states** — Disable or remove the option when service status is authoritative; server snapshot should win by default.
11. **Hook integration tests** — Add `renderHook` tests for `useKycFlow` debounce, retry, and concurrent save behavior.
12. **Reducer hardening** — Ensure `assertTransition` failures are handled gracefully rather than crashing the React update cycle.

---

## Quick reference

```bash
npm install          # install dependencies
npm start            # start Expo dev server
npm test             # run test suite
```

**Test the happy path:** fill all steps → submit → wait for approval (default: 3 polls).

**Test deterministic outcomes:** enter `APPROVE123`, `REJECT123`, `MOREINFO123`, or `FAIL123` as the document number on the document step.
