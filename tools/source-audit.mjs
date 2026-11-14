/**
 * V2 source inventory: non-runtime inspection only.
 * Drift alarms detect unexpected source files; this is not a signature,
 * access-control system or independently trusted approval decision.
 */
import { readdir } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SOURCE_ALLOWLIST = Object.freeze([
  '.github/workflows/source-only-ci.yml',
  '.github/workflows/one-time-branch-prune.yml',
  'CONSTITUTION.md',
  'README.md',
  'package.json',
  'src/constitution-lock.mjs',
  'src/offline-app.mjs',
  'src/output-gate.mjs',
  'tests/authority.test.mjs',
  'tests/isolation.test.mjs',
  'tests/source-audit.test.mjs',
  'tools/package.mjs',
  'tools/source-audit.mjs',
  'tools/module-graph-audit.mjs',
  'tests/module-graph-audit.test.mjs',
  'docs/G02_MODULE_GRAPH_PROGRESS.md',
  'tools/reproducible-package-audit.mjs',
  'tests/g02-reproducible-package.test.mjs',
  'docs/G02_PACKAGE_REPEATABILITY.md',
  'workbench/evidence-dialogue-lab.mjs',
  'tools/evidence-dialogue-cli.mjs',
  'tests/evidence-dialogue-lab.test.mjs',
  'docs/PRODUCT_EVIDENCE_DIALOGUE_LAB.md',
  'workbench/offline-candidate-port.mjs',
  'workbench/offline-candidate-reviewers.mjs',
  'workbench/reviewed-candidate-dialogue.mjs',
  'tests/reviewed-candidate-dialogue.test.mjs',
  'tools/reviewed-candidate-demo.mjs',
  'docs/PRODUCT_CANDIDATE_REVIEW_PIPELINE.md',
  'workbench/bounded-claim-dialogue.mjs',
  'tests/bounded-claim-dialogue.test.mjs',
  'tools/bounded-claim-demo.mjs',
  'docs/PRODUCT_BOUNDED_CLAIM_SIGNED_PREFLIGHT.md',
  'workbench/offline-fictional-policy-signals.mjs',
  'workbench/offline-freeform-premise-review.mjs',
  'tests/freeform-premise-challenge.test.mjs',
  'tools/freeform-premise-demo.mjs',
  'docs/PRODUCT_FREEFORM_PREMISE_CHALLENGE.md',
  'tests/session-source-provenance.test.mjs',
  'tools/session-source-provenance-demo.mjs',
  'docs/PRODUCT_SESSION_SOURCE_PROVENANCE.md',
  'owner-studio/README.md',
  'owner-studio/lib/context.js',
  'owner-studio/lib/rate-limit.js',
  'owner-studio/lib/voice-delivery.mjs',
  'owner-studio/lib/example-history.js',
  'owner-studio/lib/example-voice.js',
  'owner-studio/lib/example-selector.js',
  'owner-studio/examples/08_Example_Conversation_Library.md',
  'owner-studio/test/example-selector.test.js',
  'owner-studio/lib/gemini-main.js',
  'owner-studio/test/gemini-main.test.js',
  'owner-studio/src/reply-format.js',
  'owner-studio/test/ab-prompt-bench.test.js',
  'owner-studio/test/fixtures/ab-prompt-fixtures.js',
  'owner-studio/test/groq-reliability.test.js',
  'owner-studio/test/reply-format.test.js',
  'owner-studio/test/reply-presentation.test.js',
  'owner-studio/package.json',
  'owner-studio/public/bless-logo.webp',
  'owner-studio/public/bless-logo-transparent.webp',
  'owner-studio/vercel.json',
  'owner-studio/index.html',
  'owner-studio/src/main.js',
  'owner-studio/src/style.css',
  'owner-studio/lib/constitution.js',
  'owner-studio/lib/security.js',
  'owner-studio/api/config.js',
  'owner-studio/api/me.js',
  'owner-studio/api/chat.js',
  'owner-studio/api/tts.js',
  'owner-studio/api/transcribe.js',
  'owner-studio/test/security.test.js',
  'owner-studio/api/consent.js',
  'owner-studio/lib/consent.js',
  'owner-studio/lib/onboarding.js',
  'owner-studio/test/onboarding-routes.test.js',
  'owner-studio/test/onboarding.test.js',
  'owner-studio/test/consent-ledger.test.js',
  'owner-studio/sql/owner_consents.sql',
  'owner-studio/docs/FIVE_MODE_LAUNCH_GATE_CANDIDATE.md',
  'owner-studio/sql/ageverif_test_state.sql',
  'owner-studio/lib/ageverif-test.js',
  'owner-studio/lib/ageverif-live.js',
  'owner-studio/api/age-start.js',
  'owner-studio/api/age-callback.js',
  'owner-studio/api/age-complete.js',
  'owner-studio/src/ageverif-test-ui.js',
  'owner-studio/test/ageverif-test.test.js',
  'owner-studio/test/ageverif-live.test.js',
  'owner-studio/sql/ageverif_live_assurance.sql',
  'owner-studio/docs/GATE3_LIVE_REVIEW_CANDIDATE.md',
  'owner-studio/test/ageverif-hardening.test.js',
  'tools/challenge-review.mjs',
  'tools/preview.mjs',
  'tools/conversation-demo.mjs',
  'workbench/conversation.mjs',
  'workbench/mock-provider.mjs',
  'workbench/mock-safety.mjs',
  'workbench/signed-guard-contract.mjs',
  'workbench/offline-adversarial-guard.mjs',
  'workbench/offline-semantic-review-interface.mjs',
  'workbench/offline-self-cross-examination.mjs',
  'workbench/offline-evidence-provenance.mjs',
  'workbench/offline-evidence-chain.mjs',
  'workbench/offline-beta-preflight.mjs',
  'workbench/mock-host.mjs',
  'workbench/async-mock-host.mjs',
  'workbench/ephemeral-context.mjs',
  'workbench/two-sided-fixture-review.mjs',
  'workbench/conversation-lab.mjs',
  'workbench/mock-context-envelope.mjs',
  'workbench/mock-context-contract.mjs',
  'tests/contextual-reasoning.test.mjs',
  'tools/contextual-reasoning-demo.mjs',
  'tools/local-chat-preview.mjs',
  'tests/local-chat-preview.test.mjs',
  'tests/context-lab.test.mjs',
  'tools/context-lab-demo.mjs',
  'tests/async-mock-host.test.mjs',
  'tools/async-mock-demo.mjs',
  'tests/mock-host.test.mjs',
  'tools/mock-conversation-demo.mjs',
  'tests/conversation.test.mjs',
  'docs/NEXT_PRODUCT_MILESTONE.md',
  'tests/preview.test.mjs',
  'tests/challenge-review.test.mjs',
  'docs/ARGON_REVIEW_PACKET.md',
  'docs/DECISION_TRACE.md',
  'docs/ARGON_CANDIDATE_CONSTITUTION_ADDENDUM.md',
  'tests/argon-audit-regressions.test.mjs',
  'docs/HARD_LINE_IMPACT_REVIEW.md',
  'tests/constitution-proposal.test.mjs',
  'tests/adversarial-principles.test.mjs',
  'tests/signed-guard-contract.test.mjs',
  'tests/offline-adversarial-guard.test.mjs',
  'tests/offline-semantic-review-interface.test.mjs',
  'tests/offline-self-cross-examination.test.mjs',
  'tests/offline-evidence-provenance.test.mjs',
  'tests/offline-evidence-chain.test.mjs',
  'tests/offline-beta-preflight.test.mjs',
  'tools/beta-readiness-demo.mjs',
  'docs/BETA_READINESS_PREFLIGHT.md',
  'docs/EVIDENCE_CHAIN_BRIDGE.md',
  'docs/OFFLINE_EVIDENCE_PROVENANCE_CONTRACT.md',
  'tools/self-cross-examination-demo.mjs',
  'docs/SELF_CROSS_EXAMINATION_PROTOCOL.md',
  'docs/INDEPENDENT_SEMANTIC_REVIEW_PLAN.md',
  'docs/ADVERSARIAL_GUARD_THREAT_MODEL.md',
  'docs/RELEASE_GATES.md'
].sort());

const DEFAULT_ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const withoutDuplicates=values=>[...new Set(values)].sort();

export function compareSourceFiles(foundFiles=[]) {
  const actual=withoutDuplicates(foundFiles);
  const expected=SOURCE_ALLOWLIST;
  const found=new Set(actual);
  const allowed=new Set(expected);
  const extra=actual.filter(x=>!allowed.has(x));
  const missing=expected.filter(x=>!found.has(x));
  return Object.freeze({valid:extra.length===0&&missing.length===0,extra,missing});
}

async function listFiles(dir,prefix='') {
  const output=[];
  for(const entry of await readdir(dir,{withFileTypes:true})){
    // Git internals belong to the independent V2 Git checkout. Build outputs
    // are separately verified by the runtime package allowlist.
    if(!prefix && (entry.name==='.git'||entry.name==='dist')) continue;
    const name=prefix?prefix+'/'+entry.name:entry.name;
    if(entry.isSymbolicLink()) throw new Error('Symlink in V2 source tree: '+name);
    if(entry.isDirectory()) output.push(...await listFiles(join(dir,entry.name),name));
    else if(entry.isFile()) output.push(name);
    else throw new Error('Nonregular source entry: '+name);
  }
  return output.sort();
}

export async function auditSourceTree({root=DEFAULT_ROOT}={}) {
  return compareSourceFiles(await listFiles(resolve(root)));
}

if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const report=await auditSourceTree();
  if(!report.valid){
    console.error('V2 source inventory failed',JSON.stringify(report));
    process.exitCode=1;
  }else{
    console.log('V2 source allowlist verified; no unexpected legacy files');
  }
}
