import test from 'node:test';
import assert from 'node:assert/strict';
import {newState,parseJsonBody} from '../lib/ageverif-test.js';
import {installAgeverifTestUI} from '../src/ageverif-test-ui.js';

test('malformed JSON fails with 400 (never a 500)',()=>{
  assert.throws(()=>parseJsonBody('{"code":'),e=>e.status===400);
  assert.throws(()=>parseJsonBody('[]'),e=>e.status===400);
  assert.throws(()=>parseJsonBody(null),e=>e.status===400);
  assert.deepEqual(parseJsonBody('{"code":"abc"}'),{code:'abc'});
});

test('second click cleans old popup listeners; BroadcastChannel completion is single-shot',async()=>{
  const oldWindow=globalThis.window, oldBroadcast=globalThis.BroadcastChannel;
  const listeners=new Set(),channels=[],popups=[];
  class Channel{
    constructor(name){assert.equal(name,'bless_ageverif_test');channels.push(this);this.closed=false;}
    close(){this.closed=true;}
  }
  const win={location:{origin:'https://blessyourheartai.live'},
    addEventListener(type,fn){assert.equal(type,'message');listeners.add(fn);},
    removeEventListener(type,fn){assert.equal(type,'message');listeners.delete(fn);},
    open(){const p={closed:false,location:{replace(url){p.url=url;}},close(){p.closed=true;}};popups.push(p);return p;}
  };
  globalThis.window=win;globalThis.BroadcastChannel=Channel;
  let click,starts=0,completes=0;const statuses=[];
  const button={addEventListener(event,fn){assert.equal(event,'click');click=fn;}};
  const issued=[newState(),newState()];
  const api=async(path,payload)=>{
    if(path==='/api/age-start'){
      const state=issued[starts++];
      return {redirectUrl:`https://api.ageverif.com/v1/oauth2/checker?state=${state}`};
    }
    assert.equal(path,'/api/age-complete');
    assert.equal(payload.state,issued[1]);completes++;
    return {ok:true,persisted:false,mode:'TEST_DIAGNOSTIC_ONLY'};
  };
  try{
    const {cancel}=installAgeverifTestUI({button,api,status:s=>statuses.push(s),isOwner:()=>true});
    await click();
    assert.equal(listeners.size,1);
    assert.equal(channels.length,1);
    await click();
    assert.equal(popups[0].closed,true);
    assert.equal(channels[0].closed,true);
    assert.equal(listeners.size,1);
    assert.equal(channels.length,2);
    await channels[1].onmessage({data:{type:'bless:ageverif:test-callback',code:'eight-digit-code',state:issued[0]}});
    assert.equal(completes,0); // old state cannot complete a new attempt
    await channels[1].onmessage({data:{type:'bless:ageverif:test-callback',code:'eight-digit-code',state:issued[1]}});
    await Promise.resolve();
    assert.equal(completes,1);
    assert.equal(listeners.size,0);
    assert.equal(channels[1].closed,true);
    assert.ok(statuses.some(s=>s.includes('No adult assurance was saved')));
    cancel();
  }finally{
    if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;
    if(oldBroadcast===undefined)delete globalThis.BroadcastChannel;else globalThis.BroadcastChannel=oldBroadcast;
  }
});
