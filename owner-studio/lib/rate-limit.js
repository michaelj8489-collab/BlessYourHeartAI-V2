/** Parse validated Groq duration strings: 620ms, 14.2s, 1m5s. */
export function parseDurationMs(raw){
 if(typeof raw!=='string'||raw.length>40)return null;
 const text=raw.trim().toLowerCase();
 if(!text||!/^((?:\d+(?:\.\d+)?)(?:ms|s|m|h))+$/.test(text))return null;
 const parts=[...text.matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h)/g)];
 if(!parts.length||parts.map(p=>p[0]).join('')!==text)return null;
 const multipliers={ms:1,s:1000,m:60000,h:3600000};
 const result=parts.reduce((n,p)=>n+Number(p[1])*multipliers[p[2]],0);
 return Number.isFinite(result)&&result>=0&&result<=86400000?Math.ceil(result):null;
}
function get(headers,name){
 if(typeof headers?.get==='function')return headers.get(name);
 const key=Object.keys(headers||{}).find(k=>k.toLowerCase()===name);
 return key===undefined?null:headers[key];
}
function integerHeader(value){
 if(typeof value!=='string'||!/^\d{1,12}$/.test(value))return undefined;
 const n=Number(value);return Number.isSafeInteger(n)?n:undefined;
}
function retryAfterMs(value){
 if(value==null)return undefined;
 if(typeof value!=='string'||!/^(?:\d+(?:\.\d+)?)$/.test(value))return undefined;
 const ms=Math.ceil(Number(value)*1000);
 return Number.isFinite(ms)&&ms>=0&&ms<=86400000?ms:undefined;
}
export function rateLimitDetails(status,headers){
 if(status!==429)return null;
 const data={upstreamStatus:429};
 const ra=retryAfterMs(get(headers,'retry-after'));
 const rr=parseDurationMs(get(headers,'x-ratelimit-reset-requests'));
 const rt=parseDurationMs(get(headers,'x-ratelimit-reset-tokens'));
 const rem=integerHeader(get(headers,'x-ratelimit-remaining-requests'));
 if(ra!==undefined)data.retryAfterMs=ra;
 if(rr!==null)data.requestResetMs=rr; // Groq: RPD reset, not RPM!
 if(rt!==null)data.tokenResetMs=rt;
 if(rem!==undefined)data.remainingRequests=rem; // Groq: RPD balance
 return data;
}
/** OUTPUT retry only: trust 429 retry-after; never sleep until the daily reset. */
export function outputRetryDecision({stage,attempt,details,remainingMs,safetyBufferMs}){
 const no={retry:false,waitMs:null};
 if(stage!=='OUTPUT'||attempt!==0||details?.upstreamStatus!==429)return no;
 if(!Number.isFinite(remainingMs)||!Number.isFinite(safetyBufferMs)||remainingMs<=safetyBufferMs)return no;
 if(details.remainingRequests===0)return no;
 const waitMs=details.retryAfterMs;
 if(!Number.isSafeInteger(waitMs)||waitMs<=0||waitMs+safetyBufferMs>=remainingMs)return no;
 return {retry:true,waitMs};
}
