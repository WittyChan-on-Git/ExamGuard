const frame=document.querySelector('iframe'),live=!!frame.dataset.src.trim(),root=document.documentElement;
let cloud,state,key,active=false,pending=0,failed=false,blurred=0,lastSize=innerWidth,resizeTimer;
$('mode').textContent=live?'Assessment':'Practice mode';
$('info').textContent=CONFIG.exam+' · '+CONFIG.minutes+' min session · Microsoft Forms';
$('credentials').hidden=!live;
$('email').required=$('password').required=live;
$('intro').textContent=live?'Use your assigned Firebase account. Microsoft Forms may ask you to sign in separately.':'Try the monitoring controls without signing in. Practice events stay in this tab.';
$('support').textContent=document.fullscreenEnabled?'Full screen available · Network '+(navigator.onLine?'online':'offline'):'Standard browser mode · Full screen unavailable';
$('full').hidden=!document.fullscreenEnabled;
function save(){sessionStorage.setItem(key,JSON.stringify(state))}
function status(){
 $('sync').textContent=!live?'Practice':failed?'Log error':!navigator.onLine?'Offline':pending?'Syncing…':'Synced';
 if(failed||!navigator.onLine)$('notice').textContent='Logging interrupted. Notify faculty and keep this page open.';
}
function record(type,seconds=0){
 const event={type,seconds,at:Date.now(),session:state.id,warnings:state.n,away:state.total,review:state.review};
 if(!live){console.info(event);return Promise.resolve()}
 pending++;status();
 return cloud.f.addDoc(cloud.logs,{...event,uid:cloud.user.uid,email:cloud.user.email,received:cloud.f.serverTimestamp()}).catch(e=>{failed=true;throw e}).finally(()=>{pending--;status()})
}
function log(t,s){record(t,s).catch(()=>{})}
function tick(){
 const left=Math.max(0,Math.ceil((state.start+CONFIG.minutes*60000-Date.now())/1000));
 $('clock').textContent=left?Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'Time elapsed';
 if(!left&&!state.expired){state.expired=true;save();log('timer elapsed');$('notice').textContent='Portal timer elapsed. Check submission inside Microsoft Forms.'}
 $('count').textContent=state.n+(state.n===1?' warning · ':' warnings · ')+state.total+'s away'+(state.review?' · Review':'');
}
function warn(t,s=0){
 state.n++;state.review=state.review||state.n>=CONFIG.reviewCount||s>=CONFIG.reviewSeconds;save();tick();log(t,s);
 $('reason').textContent=(state.review?'Flagged for faculty review. ':'Warning '+state.n+'. ')+t+(s?' for '+s+' seconds.':'.');
 if(!$('mask').open)$('mask').showModal()
}
function returned(s){
 state.total+=s;save();if(s>=CONFIG.warnSeconds)warn('Page hidden',s);else log('Brief interruption',s);tick()
}
function visibility(){
 if(!active)return;
 if(document.hidden&&!state.hidden){state.hidden=Date.now();save();log('Hidden');frame.style.visibility='hidden'}
 if(!document.hidden&&state.hidden){let s=Math.floor((Date.now()-state.hidden)/1000);state.hidden=0;frame.style.visibility='';returned(s)}
}
$('login').onsubmit=async e=>{
 e.preventDefault();$('start').disabled=true;$('error').textContent='';
 try{
 if(live){
 if(!CONFIG.firebase)throw Error('Set up Firebase before opening the assessment.');
 const url=new URL(frame.dataset.src);
 if(url.protocol!=='https:'||!['forms.office.com','forms.microsoft.com','forms.cloud.microsoft'].includes(url.hostname))throw Error('Check the Microsoft Forms embed URL.');
 cloud=await connect($('email').value.trim(),$('password').value);$('password').value='';
 }
 key='exam:'+CONFIG.exam+':'+(live?cloud.user.uid:'practice');
 state=JSON.parse(sessionStorage.getItem(key)||'null');
 const resume=!!state;
 state??={id:crypto.randomUUID(),start:Date.now(),n:0,total:0,review:false,hidden:0};
 save();failed=false;await record(resume?'Reopened':'Started');
 active=true;$('home').hidden=true;$('exam').hidden=false;$('empty').hidden=live;
 if(live){frame.hidden=false;frame.src=frame.dataset.src}
 status();visibility();tick();setInterval(tick,1000);setInterval(()=>{if(active&&!document.hidden)log('Heartbeat')},60000);
 if(document.fullscreenEnabled)try{await root.requestFullscreen()}catch{$('notice').textContent='Tap Full screen when ready.'}
 }catch(err){$('error').textContent=err.code?'Unable to start. Check login, network and Firebase rules. '+err.code:err.message;$('start').disabled=false}
};
$('full').onclick=()=>root.requestFullscreen().catch(()=>{$('notice').textContent='Full screen unavailable.'});
document.addEventListener('fullscreenchange',()=>{
 $('full').hidden=!!document.fullscreenElement||!document.fullscreenEnabled;
 if(!active)return;
 if(document.fullscreenElement)log('Full screen');else setTimeout(()=>{if(active&&!document.hidden&&!$('mask').open&&!document.fullscreenElement)warn('Exited full screen')},500)
});
document.addEventListener('visibilitychange',visibility);
$('sample').onclick=()=>{if(!live)returned(5)};
$('resume').onclick=()=>$('mask').close();
$('mask').oncancel=e=>e.preventDefault();
for(const t of ['online','offline'])addEventListener(t,()=>{if(active){if(t==='online')$('notice').textContent='';status();log(t)}});
addEventListener('blur',()=>{if(active)blurred=Date.now()});
addEventListener('focus',()=>{if(active&&blurred&&!state.hidden&&Date.now()-blurred>3000)log('Focus returned (informational)');blurred=0});
screen.orientation?.addEventListener('change',()=>{if(active)log('Orientation changed')});
addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(active&&Math.abs(innerWidth-lastSize)>100)log('Width changed');lastSize=innerWidth},600)});
addEventListener('beforeunload',e=>{if(active){e.preventDefault();e.returnValue=true}});
for(const t of ['copy','cut','paste','contextmenu'])document.addEventListener(t,e=>{if(active)e.preventDefault()});
document.addEventListener('keydown',e=>{if(active&&(e.ctrlKey||e.metaKey)&&['p','s'].includes(e.key.toLowerCase()))e.preventDefault()});
$('end').onclick=async()=>{
 if(!confirm('End monitoring? This does not submit answers. Confirm only after submitting inside Forms or finishing practice.'))return;
 if(live&&(pending||!navigator.onLine||failed)){alert('Logs incomplete. Contact faculty before closing.');return}
 $('end').disabled=true;
 try{await record('Ended');active=false;sessionStorage.removeItem(key);if(cloud)await cloud.logout();location.reload()}catch{alert('Could not confirm session end. Contact faculty.');$('end').disabled=false}
};

