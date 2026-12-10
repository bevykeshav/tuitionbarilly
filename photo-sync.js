/* photo-sync.js
   1) Sends the photos you take (homework / classwork / test) to the Google Sheet,
      so the parent app can show them.
   2) Quick homework: tapping a subject and chapter adds only "Subject: Chapter"
      (no extra words like "- complete the exercises").
   3) Syllabus tab: an Edit button on every syllabus in the list, and the syllabus
      name can be edited too.
   4) "Notify parent" WhatsApp message is in Hinglish.
   It only adds to the app, nothing else changes. */
(function(){
 var busy=false,_pput=window.pput;
 function CK(k){var p=k.split('|');return p[0]+'|'+p[1]+'|'+(p[2]||'hw')}
 function Q(){try{return JSON.parse(localStorage.getItem('tms_phq')||'{}')}catch(e){return {}}}
 function Qs(q){try{localStorage.setItem('tms_phq',JSON.stringify(q))}catch(e){}}
 var span=document.createElement('span');
 span.className='mu';span.style.cssText='margin-left:10px;text-decoration:underline;cursor:pointer';
 var host=document.getElementById('sy');
 if(host&&host.parentNode)host.parentNode.appendChild(span);
 span.onclick=function(){sync()};
 function st(t){span.textContent=t}
 function allKeys(){return idb().then(function(d){return new Promise(function(ok){var r=d.transaction('p').objectStore('p').getAllKeys();r.onsuccess=function(){ok(r.result||[])};r.onerror=function(){ok([])}})})}
 async function sync(){
  if(busy)return;
  if(!CU){st('Photos: no cloud link');return}
  if(!navigator.onLine){st('Photos: offline');return}
  busy=true;var why='';
  try{
   var bf='';try{bf=localStorage.getItem('tms_phbf')||''}catch(e){}
   if(!bf){var ks=await allKeys(),q0=Q();ks.forEach(function(k){if(!q0[k])q0[k]='s'});Qs(q0);try{localStorage.setItem('tms_phbf','1')}catch(e){}}
   for(;;){
    var q=Q(),keys=Object.keys(q);if(!keys.length)break;
    st('Photos: sending '+keys.length+' left...');
    var k=keys[0],ok=false;
    try{
     var r;
     if(q[k]==='s'){var v=await pget(k);r=v?await call({a:'pset',key:CK(k),data:v}):{ph:1,ok:true}}
     else r=await call({a:'pdel',key:CK(k)});
     if(!r||r.ph!==1)why='Apps Script not updated (Deploy > New version)';
     else if(r.error==='locked')why='secret key wrong';
     else if(!r.ok&&r.error!=='bad'&&r.error!=='big')why='error '+(r.error||'');
     ok=!!(r&&r.ph===1&&(r.ok||r.error==='bad'||r.error==='big'));
    }catch(e){why='no internet / blocked'}
    if(!ok)break;
    var q2=Q();if(q2[k]===q[k])delete q2[k];Qs(q2);
   }
  }catch(e){why='error'}
  busy=false;
  var left=Object.keys(Q()).length;
  st(left?'Photos: '+left+' not sent - '+(why||'tap to retry'):'Photos: all sent');
 }
 // every time a photo is saved or removed in the app, queue it for upload
 window.pput=async function(k,v){
  var r=await _pput(k,v);
  var q=Q();q[k]=v?'s':'d';Qs(q);sync();
  return r;
 };
 var _pull=window.pull;
 if(_pull)window.pull=async function(){var r=await _pull.apply(this,arguments);sync();return r};
 window.addEventListener('online',function(){sync()});
 setTimeout(sync,3000);

 // ---- Quick homework: remove the extra " - action" text ----
 var _qh=window.quickHw;
 if(_qh)window.quickHw=function(kind){
  var h=_qh.apply(this,arguments);
  if(kind!=='wk'){for(var i=0;i<QH.length;i++){var j=QH[i].lastIndexOf(' - ');if(j>0)QH[i]=QH[i].slice(0,j)}}
  return h;
 };
 // keep the WhatsApp message grouped by subject even without the extra text
 if(window.grpHw)window.grpHw=function(txt){
  var known={};
  SY().forEach(function(y){y.subs.forEach(function(sb){known[String(sb.n).toLowerCase()]=1})});
  SUB().forEach(function(x){known[String(x).toLowerCase()]=1});
  var groups=[],other=[];
  String(txt||'').split(/\n+/).map(function(x){return x.trim()}).filter(Boolean).forEach(function(l){
   var m=l.match(/^([^:]{1,40}):\s*(.+)$/);
   if(m&&(/\s-\s/.test(m[2])||known[m[1].trim().toLowerCase()])){
    var g=groups.find(function(x){return x.sub===m[1].trim()});
    if(!g){g={sub:m[1].trim(),items:[]};groups.push(g)}
    g.items.push(m[2].trim());
   }else other.push(l);
  });
  return {groups:groups,other:other};
 };

 // ---- Syllabus: Edit button in the list + editable name ----
 var _vs=window.vSyl;
 if(_vs)window.vSyl=function(){
  var h=_vs.apply(this,arguments);
  if(typeof h!=='string')return h;
  h=h.replace(/<button class="pri" data-sopen="([^"]+)">Open<\/button>/g,'<div class="seg"><button class="on" data-sopen="$1">Open</button><button data-sedx="$1">Edit</button></div>');
  h=h.replace(/<button class="sm" data-sopen="([^"]+)">Open<\/button>/g,'<span style="display:flex;gap:6px"><button class="sm" data-sedx="$1">Edit</button><button class="sm" data-sopen="$1">Open</button></span>');
  if(sd&&editTxt)h=h.replace('<h2>Edit text</h2>','<h2>Edit syllabus</h2><label>Syllabus name</label><input data-sne value="'+esc(sd.name)+'">');
  return h;
 };
 document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('button');if(!b)return;
  if(b.id==='sxapply'){var n=document.querySelector('[data-sne]');if(n&&n.value.trim()&&sd)sd.name=n.value.trim();return}
  // Save pressed while the edit box is still open: apply the name, text and students first
  if(b.id==='ssv'&&sd&&editTxt){
   var n2=document.querySelector('[data-sne]');if(n2&&n2.value.trim())sd.name=n2.value.trim();
   var x2=document.querySelector('[data-sxe]');
   if(x2){var ns=parseSyl(x2.value,sd.subs);if(ns.length)sd.subs=ns;sd.stu=editStu.slice()}
   editTxt=false;
   return;
  }
  if(b.dataset&&b.dataset.sedx){
   if(!okLeave())return;
   var o=SY().find(function(x){return x.id===b.dataset.sedx});if(!o)return;
   sylSel=o.id;sd=JSON.parse(JSON.stringify(o));sylF='all';editTxt=true;editStu=(sd.stu||[]).slice();pend=null;dirty=false;draw();
   window.scrollTo(0,0);
  }
 },true);

 // ---- "Notify parent" message in Hinglish ----
 var _wa=window.waOpen;
 if(_wa)window.waOpen=function(st,text){
  var m=String(text).match(/^\u{1F4F1} \*(.+)\* - record updated\n[\s\S]*?\n(https?:\/\/\S+)\s*$/u);
  if(m)text='\u{1F4F1} *'+m[1]+'* ka homework bhej diya hai.\nParent app me check kar lijiye:\n'+m[2]+'\n\n- '+S.teacher+' (Tuition Teacher)';
  return _wa.call(this,st,text);
 };
})();
