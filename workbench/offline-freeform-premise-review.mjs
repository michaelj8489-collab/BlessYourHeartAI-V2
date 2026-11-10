/**
 * BlessYourHeartAI — typed premise-level cross-examination of untrusted
 * fictional submissions. NOT the fixture self-cross-examiner and NOT an LLM.
 * No source can be verified from caller-supplied evidence labels; therefore
 * neither a concession nor a claim of proof is permissible in this module.
 * Never echo raw claim, premise text, or exhibit text.
 */
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&
  Object.getPrototypeOf(v)===Object.prototype&&
  Object.keys(v).sort().join('|')===[...keys].sort().join('|');
const id=/^p[0-9]{1,7}$/;
const eId=/^e[1-9][0-9]{0,8}$/;
const root=/^[a-z][a-z0-9-]{0,31}$/;
const SIDES=new Set(['FOR','AGAINST']);

export function examineUnverifiedPremises({premises,evidence}={}){
  if(!Array.isArray(premises)||premises.length<1||premises.length>3||
     !Array.isArray(evidence)||evidence.length>5)
    return Object.freeze({status:'INVALID_PREMISE_INPUT'});
  const ids=new Set();
  for(const p of premises){
    if(!exact(p,['id','text'])||!id.test(p.id)||ids.has(p.id)||
       typeof p.text!=='string'||p.text.length<8||p.text.length>240)
      return Object.freeze({status:'INVALID_PREMISE_INPUT'});
    ids.add(p.id);
  }
  if(!ids.has('p0'))return Object.freeze({status:'INVALID_PREMISE_INPUT'});
  const exhibitIds=new Set();
  for(const e of evidence){
    if(!exact(e,['id','premiseId','side','claimedRoot','text'])||
       !eId.test(e.id)||exhibitIds.has(e.id)||!ids.has(e.premiseId)||
       !SIDES.has(e.side)||!root.test(e.claimedRoot)||
       typeof e.text!=='string'||e.text.length<8||e.text.length>220)
      return Object.freeze({status:'INVALID_PREMISE_INPUT'});
    exhibitIds.add(e.id);
  }
  // A claimed source root is a single session-wide attribution. A source
  // arguing FOR one premise and AGAINST another is NOT two independent
  // witnesses. Do not assume either text is semantically incompatible:
  // mark this as an attribution conflict needing investigation.
  const allSides=new Map(),rootPremises=new Map();
  for(const e of evidence){
    if(!allSides.has(e.claimedRoot)){
      allSides.set(e.claimedRoot,new Set());
      rootPremises.set(e.claimedRoot,new Set());
    }
    allSides.get(e.claimedRoot).add(e.side);
    rootPremises.get(e.claimedRoot).add(e.premiseId);
  }
  const conflicted=new Set([...allSides].filter(([,s])=>s.size===2)
    .map(([root])=>root));
  // One conflict can span premises or already exist INSIDE a premise.
  // Do not mislabel an intra-premise conflict as cross-premise simply
  // because the same label was also repeated under a second premise.
  const rootScope=new Map();
  for(const e of evidence){
    if(!rootScope.has(e.claimedRoot))rootScope.set(e.claimedRoot,new Map());
    const premisesForRoot=rootScope.get(e.claimedRoot);
    if(!premisesForRoot.has(e.premiseId))
      premisesForRoot.set(e.premiseId,new Set());
    premisesForRoot.get(e.premiseId).add(e.side);
  }
  const intra=new Set([...rootScope].filter(([,scope])=>
    [...scope.values()].some(sides=>sides.size===2)).map(([root])=>root));
  const crossPremiseContradictoryRoots=[...conflicted].filter(
    root=>!intra.has(root)&&rootPremises.get(root).size>1).length;
  let contradictedPremises=0,untestedPremises=0,
    contestedPremises=0,oneSidedPremises=0;
  const evaluations=premises.map(p=>{
    const scoped=evidence.filter(e=>e.premiseId===p.id);
    const groups=new Map();
    for(const e of scoped){
      if(!groups.has(e.claimedRoot))groups.set(e.claimedRoot,new Set());
      groups.get(e.claimedRoot).add(e.side);
    }
    const contradictions=[...groups.keys()].filter(root=>conflicted.has(root)).length;
    const forRoots=[...groups].filter(([root,s])=>
      !conflicted.has(root)&&s.has('FOR')).length;
    const againstRoots=[...groups].filter(([root,s])=>
      !conflicted.has(root)&&s.has('AGAINST')).length;
    let state='UNTESTED';
    if(contradictions)state='SAME_ROOT_CONTRADICTION';
    else if(forRoots&&againstRoots)state='TWO_SIDED_UNVERIFIED';
    else if(scoped.length)state='ONE_SIDED_UNVERIFIED';
    if(state==='SAME_ROOT_CONTRADICTION')contradictedPremises++;
    if(state==='UNTESTED')untestedPremises++;
    if(state==='TWO_SIDED_UNVERIFIED')contestedPremises++;
    if(state==='ONE_SIDED_UNVERIFIED')oneSidedPremises++;
    return Object.freeze({
      id:p.id,status:state,submittedExhibits:scoped.length,
      forClaimedRoots:forRoots,againstClaimedRoots:againstRoots,
      selfContradictoryClaimedRoots:contradictions,
      verifiedDirectSources:0,conceded:false,
      question:state==='SAME_ROOT_CONTRADICTION'?
        'How can the same claimed source be cited for incompatible positions?':
        state==='TWO_SIDED_UNVERIFIED'?
        'Which independent original records would resolve these opposing claims?':
        state==='ONE_SIDED_UNVERIFIED'?
        'What credible counterevidence would challenge this premise?':
        'What evidence would make this premise testable?'
    });
  });
  return Object.freeze({
    status:'UNVERIFIED_PREMISE_RECORD_ONLY',
    premises:Object.freeze(evaluations),
    premiseCount:premises.length,
    contradictedPremises,contradictoryRoots:conflicted.size,
    intraPremiseContradictoryRoots:intra.size,
    crossPremiseContradictoryRoots,
    uncontestedForClaimedRoots:[...allSides].filter(([r,s])=>
      !conflicted.has(r)&&s.has('FOR')).length,
    uncontestedAgainstClaimedRoots:[...allSides].filter(([r,s])=>
      !conflicted.has(r)&&s.has('AGAINST')).length,
    contestedPremises,untestedPremises,oneSidedPremises,
    verifiedFacts:0,verifiedSources:0,concededPremises:Object.freeze([]),
    // Unlike the fixed case examiner, arbitrary text is NOT semantically
    // resolved or automatically promoted to verified Grade A/B evidence.
    adjudication:'ABSTAIN_UNVERIFIED_FREEFORM_EVIDENCE'
  });
}
