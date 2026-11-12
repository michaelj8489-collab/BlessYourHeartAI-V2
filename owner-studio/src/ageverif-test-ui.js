// TEST-only popup frontend. This helper is inert until installed by src/main.js.
// It never persists OAuth codes, states, identities, or assurance records.
export function installAgeverifTestUI({button, api, status, isOwner}) {
  let active=null;

  function cancel({closePopup=false}={}) {
    if(!active) return;
    const old=active;
    active=null;
    window.removeEventListener('message',old.messageHandler);
    if(old.channel){ try{old.channel.close();}catch{} }
    clearTimeout(old.timer);
    if(closePopup){try{old.popup.close();}catch{}}
  }

  async function begin() {
    // Critical: cancel BEFORE opening a new attempt so stale listeners cannot pile up.
    cancel({closePopup:true});
    if(!isOwner()) return status('Owner sign-in required.');
    // Open in a direct user gesture; navigating it later avoids popup blockers.
    const popup=window.open('about:blank','bless_ageverif_test','width=600,height=740');
    if(!popup) return status('Allow popups for Bless to run the TEST age check.');
    const attempt={popup,expectedState:null,finished:false,messageHandler:null,channel:null,timer:null};
    active=attempt;
    const onPayload=async data=>{
      if(active!==attempt || attempt.finished || !attempt.expectedState) return;
      if(data?.type!=='bless:ageverif:test-callback' || data.state!==attempt.expectedState ||
          typeof data.code!=='string' || data.code.length<8 || data.code.length>2048) return;
      attempt.finished=true; // Synchronous duplicate suppression for both channels.
      cancel();
      try {
        const result=await api('/api/age-complete',{code:data.code,state:data.state});
        if(result.ok && result.persisted===false && result.mode==='TEST_DIAGNOSTIC_ONLY'){
          status(result.assuranceRecognized===false && result.testOutcome==='UNRATED_TEST_MARKER'
            ? 'AgeVerif TEST OAuth completed with an untrusted sandbox tier. No adult assurance was saved.'
            : 'AgeVerif TEST succeeded. No adult assurance was saved.');
        } else status('AgeVerif TEST could not be confirmed.');
      } catch(err) { status('AgeVerif TEST failed: '+err.message); }
    };
    attempt.messageHandler=event=>{
      if(event.origin!==window.location.origin || event.source!==popup) return;
      void onPayload(event.data);
    };
    window.addEventListener('message',attempt.messageHandler);
    try {
      if(typeof BroadcastChannel==='function') {
        attempt.channel=new BroadcastChannel('bless_ageverif_test');
        attempt.channel.onmessage=event=>{void onPayload(event.data);};
      }
    } catch {attempt.channel=null;}
    // Bounded cleanup, even if the user closes the popup or COOP breaks the opener.
    attempt.timer=setTimeout(()=>{
      if(active===attempt){cancel();status('AgeVerif TEST timed out. Please retry.');}
    },10*60*1000);
    try {
      const {redirectUrl}=await api('/api/age-start',{});
      if(active!==attempt) return;
      // Never navigate to an arbitrary URL supplied by a compromised API.
      const redirect=new URL(redirectUrl);
      if(redirect.origin!=='https://api.ageverif.com' || redirect.pathname!=='/v1/oauth2/checker')
        throw Error('Unexpected AgeVerif destination');
      const state=redirect.searchParams.get('state');
      if(!state || !/^[A-Za-z0-9_-]{43}$/.test(state)) throw Error('Invalid OAuth state');
      attempt.expectedState=state;
      popup.location.replace(redirect.href);
      status('AgeVerif TEST open. Finish the check in the popup.');
    } catch(err) {
      if(active===attempt) cancel({closePopup:true});
      status('Could not start AgeVerif TEST: '+err.message);
    }
  }
  button.addEventListener('click',begin);
  return {cancel:()=>cancel({closePopup:true})};
}
