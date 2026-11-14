/**
 * Select the SAME complete historical pairs for input screening and generation.
 * Never truncate a user or assistant message mid-turn.
 */
const size = value => JSON.stringify(value).length;
export function buildReviewContext(history, latestUser, {maxSerializedChars} = {}) {
 if (!Array.isArray(history) || history.length % 2 !== 0)
  throw new Error('History must contain complete paired user/assistant turns');
 if (typeof latestUser !== 'string' || !latestUser.trim()) throw new Error('Invalid latest user');
 if (!Number.isSafeInteger(maxSerializedChars) || maxSerializedChars < 64)
  throw new Error('Invalid context budget');
 for(let i=0;i<history.length;i++) {
  const t=history[i];
  if(!t || t.role !== (i%2===0?'user':'assistant') ||
     typeof t.content !== 'string' || !t.content.trim())
   throw new Error('Invalid or unpaired history');
 }
 const pairs=history.length/2;
 const make=selected=>({
  turns:selected.map(t=>({role:t.role,content:t.content})),
  latestUser,omittedPriorTurns:pairs-selected.length/2
 });
 if(size(make([]))>maxSerializedChars)
  throw new Error('Latest user content exceeds review budget');
 let selected=[];
 for(let n=1;n<=pairs;n++){
  const candidate=history.slice(-n*2);
  if(size(make(candidate))>maxSerializedChars)break;
  selected=candidate;
 }
 const reviewPayload=make(selected);
 return {mainHistory:reviewPayload.turns,reviewPayload,
  reviewText:JSON.stringify(reviewPayload),omittedTurns:reviewPayload.omittedPriorTurns};
}
