let events=[],cloud;
function render(){
 const latest=new Map(),open=new Map();
 for(const e of events)latest.set(e.uid+':'+e.session,e);
 for(const e of latest.values())if(e.type!=='Ended')open.set(e.uid,(open.get(e.uid)||0)+1);
 $('rows').replaceChildren();
 for(const e of latest.values()){
 let done=e.type==='Ended',flags=[];
 if(e.review)flags.push('Review');
 if(!done&&open.get(e.uid)>1)flags.push('Multiple sessions');
 if(!done&&Date.now()-e.time>135000)flags.push('Stale');
 const tr=$('rows').insertRow();
 if(flags.length)tr.style.background='#fff1da';
 for(const val of [e.email,e.session.slice(0,8),new Date(e.time).toLocaleTimeString()+' · '+e.type,e.warnings,e.away+'s',flags.join(', ')||(done?'Ended':'Recent')])tr.insertCell().textContent=val
 }
 $('msg').textContent=CONFIG.exam+' · '+latest.size+' sessions · '+events.length+' events';
}
$('login').onsubmit=async e=>{
 e.preventDefault();
 try{
 if(!CONFIG.firebase)throw Error('Configure Firebase in config.js first.');
 cloud=await connect($('email').value.trim(),$('password').value);$('password').value='';
 if(cloud.user.email!==CONFIG.faculty)throw Error('Faculty access required.');
 $('login').hidden=true;$('exit').hidden=false;
 cloud.f.onSnapshot(cloud.f.query(cloud.logs,cloud.f.orderBy('received')),snap=>{
 events=snap.docs.map(d=>({...d.data(),time:d.data().received.toMillis()}));$('panel').hidden=false;render();
 },err=>{$('msg').textContent=err.message});
 setInterval(()=>{if(!$('panel').hidden)render()},15000)
 }catch(err){$('msg').textContent=err.message}
};
$('exit').onclick=async()=>{await cloud.logout();location.reload()};
$('csv').onclick=()=>{
 const fields=['email','uid','session','type','seconds','warnings','away','review','at','time'];
 const quote=v=>'"'+String(v).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const rows=events.map(e=>fields.map(k=>quote(['at','time'].includes(k)?new Date(e[k]).toISOString():e[k])).join(','));
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([[fields.join(','),...rows].join('\r\n')],{type:'text/csv'}));a.download='exam-events.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
};
