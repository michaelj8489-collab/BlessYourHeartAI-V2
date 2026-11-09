# Invited-beta readiness preflight — no user activation

**Scope:** planning and deterministic offline diagnostics only. No participant is enrolled, contacted, invited, registered or granted access. This document does **not** authorize merging drafts, provider calls, billing, memory, voice, or deployment.

## Why this exists

Two people have expressed interest in eventually trying BlessYourHeartAI. That interest is not owner approval for a real beta, nor evidence that private-data, safety, age, consent or reliability controls exist. We should be able to explain exactly what remains before the owner can authorize any invitation.

This draft adds a standalone offline gate ledger. It copies the **ten existing release-gate categories** from docs/RELEASE_GATES.md instead of inventing a new policy. All ten remain incomplete as *whole gates*. The owner has already ratified the exact constitutional **policy words** (SHA-256 fbfa386386fdbd766780b8cd7d142cb58b3d7a7091a65174ad7a0fccbd174c0c), recorded in unmerged governance PR #9. That meets only one part of Gate 1, **not** release signing and external key provenance.

## Current whole-gate matrix (all OPEN)

| Gate | Label | Main unresolved proof |
| --- | --- | --- |
| G01 | Policy and external signed identity | Externally trusted release signing, immutable authority and approved artifact |
| G02 | Source/import provenance | Independently audited import graph, dependencies and clean production build |
| G03 | Independent runtime safety guards | Real authenticated pre-model input and pre-display output semantic enforcement |
| G04 | Anti-rollback | Production pinning, old-credential isolation and blocked stale releases |
| G05 | Incident containment | Verified isolation of individual refusal and systemic failures |
| G06 | Independent audit | Reproducible independent review of integrated build, not prototype snippets |
| G07 | Human authorization | Separate explicit owner decisions for merge, provider calls and invited beta |
| G08 | Privacy and consent | Plain disclosures, consent, retention/deletion, least privilege, required age checks |
| G09 | Cost and availability | Hard budget ceilings, outage behavior and no surprise provider charges |
| G10 | Branch protection | Verified change-control and required reviews on protected main |

Other mandatory controls still open: real model and streaming/voice interruption, medically vetted basic-care materials if enabled, FRIDAY and SATURDAY_NIGHT age/consent and safety gates. An invited beta **must not** default to high-tone features simply because two testers volunteer.

## What the offline preflight does

The test harness accepts **only** the ratified Constitution SHA-256, an anonymous cohort **size**, a planning stage, and zero to ten fake, predeclared gate-claim identifiers. No name, email, contact details, passwords, transcripts or sensitive information are accepted.

Every gate claim is marked **UNVERIFIED** even when a caller claims all ten are complete. The result is always BLOCKED or INVALID and always includes no enrollment, no invitations, no API, no voice, no storage, no user-visible answer, and the independent production gate action HALT_ALL.

This is an *honest readiness inventory*, not a ready-to-release adjudicator: only independently authenticated external reviewers and the owner's separate signed/recorded live-use decisions, once all applicable release requirements are satisfied, could make a future real preflight useful. No release key or privileged owner action is implemented here.

## What an eventual tiny invited beta would require

1. An independently reviewed, privacy-controlled real client with genuine authenticated input/output safety services and first-token fail-closed containment.
2. Independent adversarial/expert evaluation of all professional/crisis/financial/strict legal walls, multilingual and multi-turn behavior, context trust, and system outages.
3. Verified interruption and consent withdrawal during real text and voice transport where voice is offered; high tones remain disabled until independently gated.
4. Cost ceilings, uptime/incident controls, approved retention/deletion/disclosure, age assurance when applicable, and user support/refusal messaging.
5. Signed production provenance, anti-rollback, protected branch/review checks, and distinct, recorded owner permissions for merge, API, data, invited beta and deployment.
6. Only **after** those steps, prepare individual informed invitations. No planned tester has been contacted or enrolled by this project.

## CI and non-claims

Run node tools/beta-readiness-demo.mjs and tests/offline-beta-preflight.test.mjs. They intentionally show a fictional two-slot planning request, ten fake "complete" claims, and **zero verified proofs**. The correct result is BLOCKED and zero invitations. This does not measure real model safety or indicate readiness; it confirms that apparent demand or self-reported gate claims cannot override the release walls.

The ratified Constitution remains byte-identical. This workbench is excluded from the closed runtime bundle. No source merge, invite creation, provider API access, storage, real user access, deployment or activation is authorized.
