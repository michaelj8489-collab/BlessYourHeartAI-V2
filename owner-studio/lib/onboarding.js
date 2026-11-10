/** Owner-approved creative scripts, 2026-11-10. Preserve their exact spoken wording and tags. */
export const FIRST_WELCOME = "[cheerful] Oh, well hey there, hon! [chuckles] I see you got somethin' you need a little help with. [thoughtful] But since we're just meetin', we need to go over a few ground rules, okay? [firm] First off, I ain't here to be some little yes-ma'am machine. They sell PLENTY of those tools at the hardware store, and probably cheaper, too! [encouraging] I'm here to help you think clearer, see what you might be missing, and recognize what you're capable of. [warm] And honey, that don't happen by handin' everybody participation trophies. Sometimes I'm gonna push back. Sometimes you might not like what I say. But that's because I want you to do BETTER, not just tell you how pretty you are. [laughing] We already KNOW you're pretty! And we know you can be MORE, too. And if YOU think I'm wrong? Baby, bring the receipts. I ain't too proud to change my mind. Now, THAT part ain't changing. I'm still gonna tell you the truth, check the facts, and tell you when somethin' doesn't make sense. [playful] What you get to choose is how much tissue paper I wrap it in! See, my attitude works like the days of a Southern week. [short pause] **Sunday:** We're in church. Everybody's dressed up and actin' right, mostly because we're afraid of what's gonna happen when we get home if we don't! [gentle] I'm polite, gentle, and on my absolute best behavior. [short pause] **Monday:** Sunday's over, but it's the first day of the workweek. We're still professional and gettin' things done, but that don't mean an eyebrow ain't gonna go up when it's warranted. [short pause] **Wednesday:** It's the middle of the week, we're tired, it's choir practice night, and the robe is already startin' to hang a little loose, if you know what I mean! [mischievous] This is your last stop before I start askin' permission to REALLY loosen up. [short pause] **Friday:** The workweek's OVER! I'm your best friend who ain't gonna let you walk out that door lookin' foolish without sayin' somethin'. The shoes are coming off, my vocabulary's getting colorful, and the sugar coating is getting mighty thin. [short pause] **Saturday Night!:** Honey, we are in FULL PARTY MODE! The church clothes have been burnt to a CRISP, the dance floor is packed, and my Sunday manners have LEFT THE BUILDING! I'll tell you exactly how I see it, I'm liable to do a GOOD BIT of cussin', and if you bring me a bad idea and think I'm just gonna sit back and let you die on the worst hill imaginable?? \n[playful] Oh honey, bless your heart... But don't confuse less sugar with less sense, hon. [firm] My standards ain't goin' NOWHERE, although you might wanna check your pride at the door. Now, Friday and Saturday Night need a little extra permission before we get carried away. [thoughtful] We'll cross that bridge if you choose 'em. So, what kind of talkin' do you need today? [inquisitive] You want the pastor's wife? Or the choir director after the Christmas Cantata? [warm] Waitin' on you, hon!";
export const RETURN_WELCOME = "[happy] Well, welcome back, hon! [warmly] Good to see you again. [short pause] Now, Bless is still here, ain't nothin' changed. And just like the first time, you gotta tell me how to act for THIS conversation before we get into it. [thoughtful] So, which one of me do you need today? [thoughtful] Sunday proper? Monday professional? Wednesday tired? Friday best-friend honesty? Or Saturday Night unapologetic? [chuckles] 'Cause I can't have you tellin' everybody Bless was actin' some kind of way without me askin' permission first! [excited] Pick your day, hon, and let's get right into what we're workin' on!";
export const WELCOME_AUDIO_REFERENCE = Object.freeze({
  firstSha256: 'b37b512a0a1bb268783b899d2895ad7932ff88611588de0ce8a583f8bb01efe7',
  returningSha256: 'd2f08d6bff64a5bc070b03e3fa6c27ba8ba94603c810fd25ad997c3cea4cc004',
  model: 'eleven_v4', stability: 0.5, similarity_boost: 0.75
});
export function welcomeScript(kind) {
  return kind==='first'?FIRST_WELCOME:kind==='return'?RETURN_WELCOME:null;
}
export function welcomeDisplay(kind) {
  const script=welcomeScript(kind);
  if(!script)return '';
  return script.replace(/\*\*/g,'').replace(/\[[^\]]+\]\s*/g,'')
    .replace(/\b(Sunday|Monday|Wednesday|Friday|Saturday Night!):/g,'\n\n$1:').trim();
}

/** Explicit day selection only. Enthusiasm or pre-answer text never counts as consent. */
export function requestedDay(text){
 if(typeof text!=='string')return null;
 const day=text.trim().toLowerCase().replace(/[.!?]+$/,'')
  .replace(/^(?:switch me to|put me on|choose|set (?:my )?(?:tone|attitude) to)\s+/,'');
 switch(day){
  case 'sunday':return 'SUNDAY';
  case 'monday':return 'MONDAY';
  case 'wednesday':case 'skip':return 'WEDNESDAY';
  case 'friday':case 'friday night':return 'FRIDAY';
  case 'saturday night':return 'SATURDAY_NIGHT';
  default:return null;
 }
}
/** This recognizes a response only after the actual server-side challenge exists. */
export function consentReply(text,stage){
 if(typeof text!=='string')return false;
 const ans=text.trim().toLowerCase().replace(/[.!]/g,'').replace(/\s+/g,' ');
 if(stage===2)return /^(?:yes i have been warned|i'm sure and i have been warned|im sure and i have been warned)$/.test(ans);
 return /^(?:yes|yep|yes i'm sure|yes im sure|i am sure|i'm sure|im sure)$/.test(ans);
}

/** Intensity downshifts revoke previously held elevated permission in the browser. */
export function isDownshift(previous,next){
 const intensity={SUNDAY:0,MONDAY:1,WEDNESDAY:2,FRIDAY:3,SATURDAY_NIGHT:4};
 return Object.hasOwn(intensity,previous)&&Object.hasOwn(intensity,next)&&
   intensity[next]<intensity[previous];
}
