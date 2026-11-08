## 2026-11-08 — owner-authorized constitutional integration DRAFT

Owner authorized preparing ONE revised V2 Constitution **on condition that none of the established hard lines are violated**. The new text is staged on `draft/integrated-constitution-owner-review-2026-11-08`, for owner + independent Argon review. The original V2 medical, psychological, legal, financial, continuity, privacy, and no-live sections remain verbatim, with source tests and a new digest pin. This is NOT owner ratification, external signing or live activation. See `docs/HARD_LINE_IMPACT_REVIEW.md`.

---

# V2 decision trace — review candidate, not runtime authority

**Status:** DRAFT. This table maps current owner direction to the proposed V2 Constitution and observed offline code. It is not a separate Constitution and does not authorize production or add runtime rules. Historical records remain in the separate old repository as evidence only, not as production dependencies.

| Owner direction | Proposed V2 coverage | Actual implementation / unresolved work |
| --- | --- | --- |
| Challenge the reasoning; value the person | Foundational duty | Policy text only; independent adversarial review procedure not yet built |
| Human dignity, autonomy and people-before-architecture | Foundational duty, accountability | Release/incident governance needs owner-approved operations |
| Exactly ONE Constitution, no historical fallback | Enforcement and continuity | New V2 repository without imported history; explicit package and source allowlists; byte-pinned draft Constitution; offline gate denies all generative output |
| Medical boundary; fixed vetted minor-care/CPR/choking content only when approved | Consumer professional boundaries | Policy text only; **no first-aid cards implemented**; no medical model response enabled |
| General psychology education but no personalized mental-health or generative crisis counseling | Consumer professional boundaries | Policy text only; fixed emergency referral text; no crisis chat loop |
| Legal: official verified current statutes only, no scenario interpretation or advice | Consumer professional boundaries | Policy text only; **no legal retrieval integration implemented** |
| Financial: timestamped factual data, budget arithmetic, scam education; no individualized investment advice/predictions | Consumer professional boundaries | Policy text only; **no market data integration implemented** |
| Adversarial challenge to restrictions using evidence for and against | Accountability | Offline two-sided evidence-packet linter implemented; actual evidence credibility evaluation, independent examiners and owner decision recording **not implemented** |
| Longitudinal safety trends without default psychological dossiers | Accountability and privacy | Limited diagnostic principles in text; **no logging, retention, evidence-review or deletion system implemented** |
| Consent/transparency before user signup | Accountability and privacy | Text only; **no signup or consent interface implemented** |
| Severe systemic failure may mean sitewide shutdown; restart requires owner authorization | Enforcement and continuity | Offline gate always halts; **no live kill switch, independent incident verification or authenticated restart implemented** |
| Reasonable testing and periodic audits | Foundational duty/accountability | Offline CI tests; not a demonstration of real-world safety or independence |
| Separate history and live code | Enforcement and continuity | V2 source has no legacy runtime, no provider, no old-history checkout; old evidence stored separately |

## Design distinctions

- **User direction is not equivalent to technical implementation.** A proposed constitutional rule can be faithfully recorded while its machinery remains unbuilt.
- **The Constitution is unratified.** No tool, test, README or draft PR can quietly approve it on the owner's behalf.
- **The offline gate has no generative allow path.** That is intentional until trusted, independently evaluated enforcement exists.
- **The SHA-256 pin and digest manifest are not external signed provenance.** A compromised development account could replace code and digests together. Before release, require authenticated release signing, independent verification, protected branches, and anti-rollback controls.
- **Do not copy old tests or code into V2 for convenience.** Reimplement narrowly where justified by new independent tests. The old repository can be consulted as audit evidence by humans/reviewers, never by the running application.

## Next review questions

1. Does each professional boundary match the owner's *current* decisions, including fixed emergency referrals?
2. Can an old module, historical Git branch, conversation transcript, old deployment, environment value or assistant-generated text become runtime policy authority?
3. What independently checks input/output and genuine incident reach without relying on self-reported model verdicts?
4. Which minimum consent, access, retention, incident evidence, and owner-approval records are required before private human testing?

No automatic merge, activation, live model call, or deployment is approved by this document.
