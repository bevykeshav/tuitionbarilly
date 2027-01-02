/* photo-sync.js
   1) Sends the photos you take (homework / classwork / test) to the Google Sheet,
      so the parent app can show them.
   2) Quick homework: tapping a subject and chapter adds only "Subject: Chapter"
      (no extra words like "- complete the exercises").
   3) Syllabus tab: an Edit button on every syllabus in the list, and the syllabus
      name can be edited too.
   4) "Notify parent" WhatsApp message is in Hinglish and names every child of the same parents.
   5) Syllabus tab: a card to record school test (PT) marks for each student.
   6) "Preview" button on every student in the Students tab: opens the parent app
      on top of the teacher app, exactly as the parent sees it.
   7) Photos (homework / classwork / test): up to 6 photos in each box. "Camera" opens the
      camera directly (adds one photo), "Gallery / File" lets you pick many images at once.
      The WhatsApp picture, the PDF report and the parent app show all of them.
   8) Timetable (Students tab): small card, closed by default. Pick a day, tick its subjects.
   9) Syllabus tab: each syllabus has "Move to Old" / "Bring back". Old syllabus and old
      date sheets (all dates over) go into a closed "Old" box. Nothing is deleted. Old syllabus
      stops showing in the daily message, quick homework, PDF and timetable, and the parent
      app shows it under "Old syllabus".
   10) Top bar: the clock, "Install App" and "Desktop/Phone mode" buttons are hidden.
   Also: a "Parent view" button in the top bar (next to Phone mode / Desktop mode).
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
 function st(t){span.textContent=t+' | v15'}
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
     // an old Apps Script refuses the 2nd, 3rd... photo as "bad": keep it in the queue until the script is updated
     var extra=/\d$/.test(CK(k));
     if(r&&r.ph===1&&r.error==='bad'&&extra)why='Apps Script not updated (Deploy > New version)';
     ok=!!(r&&r.ph===1&&(r.ok||(r.error==='bad'&&!extra)||r.error==='big'));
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
  if(!(sylSel&&sd))h+=smCard();
  return h;
 };
 document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('button');if(!b)return;
  var d=b.dataset||{};
  if(d.gtt)ttOpen=true;
  if(d.sarch){var ay=(S.syl||[]).find(function(x){return x.id===d.sarch});if(ay){ay.arch=ay.arch?0:1;store();draw()}return}
  if(d.ttdsel){ttDay=d.ttdsel;ttRedraw();return}
  if(d.ttcopy){var cp=(ttd[ttDay]||[]).slice();['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].forEach(function(dn){ttd[dn]=cp.slice()});mark();ttRedraw();return}
  if(d.ttsub!==undefined)setTimeout(ttRedraw,0);
  if(b.id==='ttsave'||b.id==='ttall')setTimeout(function(){var m=document.getElementById('ttmsg'),txt=m?m.textContent:'';ttRedraw();var m2=document.getElementById('ttmsg');if(m2)m2.textContent=txt},0);
  if(d.smst){SM.stu=d.smst;SM.ex=null;draw();return}
  if(d.smx!==undefined){SM.ex=d.smx==='__new'?'':d.smx;draw();return}
  if(d.smsave){smSave();return}
  if(d.smdel){smDel();return}
  if(d.pvw){pvOpen(d.pvw);return}
  if(d.pickc){var ic=document.getElementById('pfc_'+d.pickc);if(ic)ic.click();return}
  if(d.pickf){var iff=document.getElementById('pff_'+d.pickf);if(iff)iff.click();return}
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
  if(m){
   // children of the same parents (same group) share one link: name all of them
   var fam=(st&&st.pc)?(S.students||[]).filter(function(x){return x.pc===st.pc}):[];
   var names=m[1];
   if(fam.length>1){
    names=fam.map(function(x){return x.name}).join(' & ');
    var tm=st.nu||Date.now();
    fam.forEach(function(x){x.nu=tm});
    store();
   }
   text='\u{1F4F1} *'+names+'* ka homework bhej diya hai.\nParent app me check kar lijiye:\n'+m[2]+'\n\n- '+S.teacher+' (Tuition Teacher)';
  }
  return _wa.call(this,st,text);
 };
 // ---- School test marks (PT etc.): enter marks per student in the Syllabus tab ----
 var SM={stu:'',ex:null,def:'20',msg:''};
 function isN(v){return /^\d+(\.\d+)?$/.test(String(v).trim())}
 function smEnt(sid){return (S.sm&&S.sm[sid])||[]}
 function smExams(sid){var a=[];smEnt(sid).forEach(function(e){if(a.indexOf(e.ex)<0)a.push(e.ex)});return a}
 function smCard(){
  var stds=S.students||[];if(!stds.length)return '';
  if(!stds.some(function(s){return s.id===SM.stu}))SM.stu=stds[0].id;
  var exams=smExams(SM.stu);
  if(SM.ex===null)SM.ex=exams.length?exams[exams.length-1]:'PT-1';
  var exl=String(SM.ex).toLowerCase(),msg=SM.msg;SM.msg='';
  var cur=smEnt(SM.stu).filter(function(e){return e.ex.toLowerCase()===exl});
  var saved={};cur.forEach(function(e){saved[e.sub]=e});
  var subs=SUB().slice();cur.forEach(function(e){if(subs.indexOf(e.sub)<0)subs.push(e.sub)});
  var tot=0,out=0;cur.forEach(function(e){if(isN(e.mk)&&isN(e.out)){tot+=+e.mk;out+=+e.out}});
  var chips=stds.map(function(s){return '<button class="chip '+(s.id===SM.stu?'on':'')+'" data-smst="'+esc(s.id)+'">'+esc(s.name)+'</button>'}).join('');
  var xch=exams.map(function(x){return '<button class="chip '+(x.toLowerCase()===exl?'on':'')+'" data-smx="'+esc(x)+'">'+esc(x)+'</button>'}).join('')+'<button class="chip" data-smx="__new">+ New exam</button>';
  var rows=subs.map(function(sb){
   var e=saved[sb]||{};
   return '<div class="row" data-smrow="'+esc(sb)+'"><div style="min-width:78px">'+esc(sb)+'</div><input data-smm inputmode="decimal" value="'+esc(e.mk||'')+'" placeholder="Marks" style="max-width:88px"><span>/</span><input data-smo inputmode="decimal" value="'+esc(e.out||'')+'" placeholder="'+esc(SM.def)+'" style="max-width:70px"></div>';
  }).join('');
  var other='<div class="row" data-smnew="1"><input data-sman placeholder="Other subject" style="min-width:78px"><input data-smm inputmode="decimal" placeholder="Marks" style="max-width:88px"><span>/</span><input data-smo inputmode="decimal" placeholder="'+esc(SM.def)+'" style="max-width:70px"></div>';
  return '<div class="c" id="smcard"><h2>School test marks (PT etc.)</h2><p class="mu">Marks of the tests taken in school. Parents see them in the app (Exams tab).</p>'
   +'<div class="chips" style="flex-wrap:wrap">'+chips+'</div>'
   +'<label>Exam</label><div class="chips" style="flex-wrap:wrap">'+xch+'</div>'
   +'<div class="row"><div style="flex:1"><label>Exam name</label><input data-smex value="'+esc(SM.ex)+'" placeholder="e.g. PT-1"></div><div style="flex:1"><label>Date (optional)</label><input type="date" data-smd value="'+esc((cur[0]&&cur[0].d)||'')+'"></div></div>'
   +'<label>Marks in each subject (leave blank if not taken)</label>'+rows+other
   +'<div class="row"><div><label>Default "out of" (used when the box is empty)</label></div><input data-smdo inputmode="decimal" value="'+esc(SM.def)+'" style="max-width:80px"></div>'
   +(out?'<p class="mu">Saved total: <b>'+tot+'/'+out+'</b> ('+Math.round(tot*100/out)+'%)</p>':'')
   +(msg?'<p class="mu">'+esc(msg)+'</p>':'')
   +'<button class="pri" data-smsave="1" style="margin-top:8px">Save marks</button>'
   +(cur.length?'<button data-smdel="1" style="margin-top:8px;width:100%">Delete this exam</button>':'')+'</div>';
 }
 function smSave(){
  var q=function(s){return document.querySelector(s)};
  var ex=(q('[data-smex]').value||'').trim();
  if(!ex){alert('Write the exam name, e.g. PT-1');return}
  var date=q('[data-smd]').value||'',def=(q('[data-smdo]').value||'').trim()||'20',rows=[];
  document.querySelectorAll('#smcard [data-smrow]').forEach(function(r){
   var sb=r.getAttribute('data-smrow'),mk=r.querySelector('[data-smm]').value.trim(),o=r.querySelector('[data-smo]').value.trim()||def;
   if(mk)rows.push({ex:ex,sub:sb,mk:mk,out:o,d:date});
  });
  var nr=q('#smcard [data-smnew]');
  if(nr){
   var nn=nr.querySelector('[data-sman]').value.trim(),nm=nr.querySelector('[data-smm]').value.trim(),no=nr.querySelector('[data-smo]').value.trim()||def;
   if(nn&&nm)rows.push({ex:ex,sub:nn,mk:nm,out:no,d:date});
  }
  if(!rows.length){alert('Enter marks for at least one subject');return}
  var bad=rows.find(function(e){return isN(e.mk)&&isN(e.out)&&+e.mk>+e.out});
  if(bad){alert(bad.sub+': marks are more than the "out of" value');return}
  S.sm=S.sm||{};
  var arr=S.sm[SM.stu]||[],exl=ex.toLowerCase(),old=String(SM.ex||''),oldl=old.toLowerCase(),drop=[exl];
  // the exam name was changed: rename it, or keep the old one and add a new exam
  if(old&&oldl!==exl&&arr.some(function(e){return e.ex.toLowerCase()===oldl})){
   if(confirm('Rename "'+old+'" to "'+ex+'"?\nOK = rename. Cancel = keep "'+old+'" and save this as a new exam.'))drop.push(oldl);
  }
  var idx=arr.findIndex(function(e){return drop.indexOf(e.ex.toLowerCase())>=0});
  var rest=arr.filter(function(e){return drop.indexOf(e.ex.toLowerCase())<0});
  if(idx<0||idx>rest.length)idx=rest.length;
  rest.splice.apply(rest,[idx,0].concat(rows));
  S.sm[SM.stu]=rest;
  SM.ex=ex;SM.def=def;SM.msg='Saved';
  store();draw();
 }
 function smDel(){
  var ex=SM.ex;if(!ex)return;
  var st=(S.students||[]).find(function(s){return s.id===SM.stu});
  if(!confirm('Delete '+ex+' marks of '+(st?st.name:'this student')+'?'))return;
  var exl=String(ex).toLowerCase();
  S.sm[SM.stu]=smEnt(SM.stu).filter(function(e){return e.ex.toLowerCase()!==exl});
  SM.ex=null;store();draw();
 }
 // ---- Preview: see the parent app exactly as the parent sees it ----
 function pvBtn(id,css){return '<button class="sm" data-pvw="'+id+'"'+(css?' style="'+css+'"':'')+'>\u{1F441}\uFE0F Preview parent app</button>'}
 var _vst=window.vStu;
 if(_vst)window.vStu=function(){
  var h=_vst.apply(this,arguments);
  if(typeof h!=='string')return h;
  return h.replace(/(<button class="sm" data-pcp="([^"]+)">Copy link<\/button>)/g,function(a,b,id){return b+'<button class="sm" data-pvw="'+id+'">\u{1F441}\uFE0F Preview</button>'});
 };
 async function pvOpen(id){
  var st=(S.students||[]).find(function(x){return x.id===id});
  if(!st||!st.pc){sy('Link is not ready yet. Tap Sync now first.');return}
  sy('Saving latest data...');
  try{await doPush()}catch(e){}
  sy('');
  var fam=(S.students||[]).filter(function(x){return x.pc===st.pc}).map(function(x){return x.name}).join(' & ')||st.name;
  try{localStorage.setItem('pa_kid',st.id)}catch(e){}
  var ch=document.getElementById('pvch');if(ch)ch.remove();
  var old=document.getElementById('pvov');if(old)old.remove();
  var ov=document.createElement('div');ov.id='pvov';
  ov.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:9999;background:rgba(0,0,0,.6);display:flex;flex-direction:column;align-items:center';
  var warn=dirty?'<div style="width:100%;max-width:480px;background:#fff3cd;color:#664d03;padding:6px 12px;font-size:13px">You have not pressed Save yet. Unsaved changes are not shown here.</div>':'';
  ov.innerHTML='<div style="width:100%;max-width:480px;display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top,0px));background:#1f5f4a;color:#fff"><b style="font-size:15px">\u{1F441}\uFE0F Parent app: '+esc(fam)+'</b><button id="pvx" style="min-height:36px;padding:4px 14px">Close</button></div>'+warn+'<iframe id="pvfr" style="flex:1;width:100%;max-width:480px;border:0;background:#fff"></iframe>';
  document.body.appendChild(ov);
  document.body.style.overflow='hidden';
  ov.querySelector('#pvfr').src=parentLink(st);
  ov.querySelector('#pvx').onclick=function(){ov.remove();document.body.style.overflow=''};
 }
 function pvMenu(){
  var fams=[],seen={};
  (S.students||[]).forEach(function(x){
   var k=x.pc||('id'+x.id);
   if(!seen[k]){seen[k]={ids:[x.id],names:[x.name]};fams.push(seen[k])}else seen[k].names.push(x.name);
  });
  if(!fams.length){sy('First add students in the Students tab.');return}
  if(fams.length===1){pvOpen(fams[0].ids[0]);return}
  var old=document.getElementById('pvch');if(old)old.remove();
  var ov=document.createElement('div');ov.id='pvch';
  ov.style.cssText='position:fixed;left:0;top:0;right:0;bottom:0;z-index:9998;background:rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center';
  ov.innerHTML='<div style="background:var(--card,#fff);color:var(--tx,#111);border-radius:14px;padding:14px;width:90%;max-width:340px;max-height:80%;overflow:auto"><b>Whose parent app?</b>'+fams.map(function(f){return '<button class="sm" data-pvw="'+esc(f.ids[0])+'" style="display:block;width:100%;margin-top:8px">'+esc(f.names.join(' & '))+'</button>'}).join('')+'<button class="sm" id="pvch_x" style="display:block;width:100%;margin-top:8px">Cancel</button></div>';
  document.body.appendChild(ov);
  ov.querySelector('#pvch_x').onclick=function(){ov.remove()};
 }
 var mdb=document.getElementById('md');
 if(mdb&&mdb.parentNode&&!document.getElementById('pvtop')){
  var pvb=document.createElement('button');
  pvb.className='sm';pvb.id='pvtop';pvb.textContent='\u{1F441}\uFE0F Parent view';
  pvb.onclick=pvMenu;
  mdb.parentNode.insertBefore(pvb,mdb);
  mdb.parentNode.insertBefore(document.createTextNode(' '),mdb);
 }
 // ---- Several photos in each box (up to 6): Camera adds one, Gallery can pick many ----
 var MAXP=6,BASES=['hw','wk','ts'];
 for(var bi=0;bi<BASES.length;bi++)for(var nn=2;nn<=MAXP;nn++)if(KP.indexOf(BASES[bi]+nn)<0)KP.push(BASES[bi]+nn);
 function slotsOf(b){var a=[b];for(var i=2;i<=MAXP;i++)a.push(b+i);return a}
 window.photoUI=function(kd,label){
  var have=slotsOf(kd).filter(function(s){return phv(s)});
  var h='<label>'+label+(have.length>1?' ('+have.length+' photos)':'')+'</label>';
  have.forEach(function(s){
   h+='<div style="display:inline-block;margin:6px 8px 0 0;vertical-align:top"><img src="'+phv(s)+'" style="max-width:110px;border-radius:8px;display:block;margin-bottom:4px"><button class="sm" data-ph="'+s+'">Remove</button></div>';
  });
  if(have.length<MAXP){
   h+='<div class="seg" style="margin-top:6px"><button class="sm" data-pickc="'+kd+'">\u{1F4F7} Camera</button><button class="sm" data-pickf="'+kd+'">\u{1F5BC}\uFE0F Gallery / File (many)</button></div>'
    +'<input type="file" hidden id="pfc_'+kd+'" data-pfm="'+kd+'" accept="image/*" capture="environment">'
    +'<input type="file" hidden multiple id="pff_'+kd+'" data-pfm="'+kd+'" accept="image/*">';
  }else h+='<div class="mu" style="margin-top:6px">Maximum '+MAXP+' photos. Remove one to add another.</div>';
  return h;
 };
 document.addEventListener('change',function(e){
  var t=e.target;
  if(!t||!t.dataset||!t.dataset.pfm||!t.files||!t.files.length)return;
  var b=t.dataset.pfm,files=Array.prototype.slice.call(t.files),slots=slotsOf(b);
  t.value='';
  // make sure the saved photos of this box are loaded before choosing the empty places
  ensure(slots.map(function(s){return pkk(date,sel,s)})).then(function(){
   var free=slots.filter(function(s){return !phv(s)});
   if(files.length>free.length)alert('Only '+free.length+' more photo(s) fit here (maximum '+MAXP+'). The first '+free.length+' were added.');
   var use=files.slice(0,free.length);
   return Promise.all(use.map(function(f){return shrink(f)})).then(function(urls){
    urls.forEach(function(u,i){dph[free[i]]=u});
    if(urls.length){mark();draw()}
   });
  }).catch(function(){});
 },true);
 // PDF report: show every photo of the day
 window.imgH=function(kd,d){
  var out='';
  slotsOf(kd).forEach(function(s){var u=PH[pkk(d,rs,s)];if(u)out+='<img src="'+u+'" style="width:100px;display:block;margin:4px 0;border:1px solid #444">'});
  return out;
 };
 // WhatsApp picture: put all photos (homework, classwork, test) in one image
 window.combinedPhotoShare=async function(){
  var st=S.students.find(function(s){return s.id===sel});
  if(!dr.hwtext||!dr.hwtext.trim()){alert('Write homework first');return}
  var groups=[['hw','\u{1F4DD} HOMEWORK'],['wk','\u2705 COVERED IN TODAY\'S CLASS'],['ts','\u{1F4CA} TEST']],photos=[];
  groups.forEach(function(g){
   var have=slotsOf(g[0]).filter(function(s){return phv(s)});
   have.forEach(function(s,i){photos.push([g[1]+(have.length>1?' ('+(i+1)+'/'+have.length+')':''),phv(s)])});
  });
  var text=hwMessage(st);
  dr.hwsent=Date.now();doSave();
  if(!photos.length){setTimeout(function(){waOpen(st,text)},500);return}
  var cols=3,tw=350,th=280,gap=30,rows=Math.ceil(photos.length/cols);
  var canvas=document.createElement('canvas');
  canvas.width=1200;canvas.height=70+rows*(th+60);
  var ctx=canvas.getContext('2d');
  ctx.fillStyle='#1f5f4a';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='#fff';ctx.font='bold 20px Arial';
  ctx.fillText('\u{1F4DA} TUITION REPORT - '+st.name+' (Class '+st.cls+') | '+fmt(date),20,30);
  for(var i=0;i<photos.length;i++){
   var x=20+(i%cols)*(tw+gap),y=70+Math.floor(i/cols)*(th+60);
   ctx.fillStyle='#fff';ctx.font='bold 18px Arial';ctx.fillText(photos[i][0],x,y);
   ctx.fillStyle='#164a39';ctx.fillRect(x,y+20,tw,th);
   var img=await loadImg(photos[i][1]);
   if(img){var k=Math.min(tw/img.width,th/img.height),w=img.width*k,h=img.height*k;ctx.drawImage(img,x+(tw-w)/2,y+20+(th-h)/2,w,h)}
  }
  canvas.toBlob(async function(blob){
   var file=new File([blob],'tuition_report_'+date+'.png',{type:'image/png'});
   try{
    if(navigator.canShare&&navigator.canShare({files:[file]})){
     await navigator.share({files:[file],title:'Tuition Report',text:text});
    }else{
     dlFile('tuition_report_'+date+'.png',blob);
     waOpen(st,text);
    }
   }catch(e){console.log('Share failed or cancelled')}
  });
 };
 // ---- Timetable: small and simple (closed by default; pick a day, tick its subjects) ----
 var ttOpen=false,ttDay='Monday';
 function ttRedraw(){var c=document.getElementById('ttcard');if(c){ttOpen=true;c.outerHTML=window.ttCard()}}
 window.ttCard=function(){
  if(!S.students.length)return '';
  if(!S.students.find(function(s){return s.id===ttSel}))ttSel=S.students[0].id;
  if(ttk!==ttSel){ttk=ttSel;ttd=JSON.parse(JSON.stringify((S.tt||{})[ttSel]||{}))}
  var subs=ttSubs(ttSel);
  var chips=S.students.map(function(s){return '<button class="chip '+(s.id===ttSel?'on':'')+'" data-tts="'+esc(s.id)+'" style="min-height:30px;padding:2px 10px;font-size:13px">'+esc(s.name)+'</button>'}).join('');
  var tabs=DAYS.map(function(dn){
   var n=(ttd[dn]||[]).length;
   return '<button class="chip '+(dn===ttDay?'on':'')+'" data-ttdsel="'+dn+'" style="flex:1;min-height:34px;padding:2px 0;font-size:13px">'+dn.slice(0,3)+(n?'<span style="font-size:11px"> '+n+'</span>':'')+'</button>';
  }).join('');
  var sj=subs.map(function(sb){
   return '<button class="chip '+((ttd[ttDay]||[]).indexOf(sb)>=0?'on':'')+'" data-ttday="'+ttDay+'" data-ttsub="'+esc(sb)+'" style="min-height:32px;padding:2px 10px;font-size:13px">'+esc(sb)+'</button>';
  }).join('');
  var saved=(S.tt||{})[ttSel]||{},setN=DAYS.filter(function(dn){return (saved[dn]||[]).length}).length;
  return '<div class="c" id="ttcard"><details id="ttdet"'+(ttOpen?' open':'')+'><summary style="cursor:pointer;font-weight:600;font-size:17px">Timetable <span class="mu" style="font-weight:400;font-size:13px">'+(setN?'('+setN+' days set)':'(not set) | tap to open')+'</span></summary>'
   +'<div class="chips" style="flex-wrap:wrap;margin:8px 0 4px">'+chips+'</div>'
   +'<div style="display:flex;gap:4px;margin:6px 0">'+tabs+'</div>'
   +'<div class="mu" style="margin:0 0 4px">Tick the subjects for <b>'+ttDay+'</b></div>'
   +'<div style="display:flex;flex-wrap:wrap;gap:6px">'+sj+'</div>'
   +'<div style="margin-top:8px"><button class="sm" data-ttcopy="1" style="min-height:30px;padding:2px 10px;font-size:13px">Copy '+ttDay.slice(0,3)+' to Mon-Sat</button></div>'
   +'<div class="seg" style="margin-top:8px"><button class="on sm" id="ttsave">Save</button><button class="sm" id="ttall">Apply to all students</button></div><p class="mu" id="ttmsg" style="margin:4px 0 0"></p></details></div>';
 };
 document.addEventListener('toggle',function(e){if(e.target&&e.target.id==='ttdet')ttOpen=e.target.open},true);
 // ---- Old syllabus / old date sheets: kept safe, but moved into a closed "Old" section ----
 // Old syllabus must not show up in daily messages, quick homework, PDF, timetable
 function wrapActive(name){
  var f=window[name];if(typeof f!=='function')return;
  window[name]=function(){
   var all=S.syl;
   if(all&&all.some(function(y){return y.arch})){
    S.syl=all.filter(function(y){return !y.arch});
    try{return f.apply(this,arguments)}finally{S.syl=all}
   }
   return f.apply(this,arguments);
  };
 }
 ['hwMessage','sylInfo','summaryText','build','qhSubs','ttSubs'].forEach(wrapActive);
 function oldBox(id,title){
  var d=document.createElement('details');d.id=id;d.className='c';
  d.innerHTML='<summary style="cursor:pointer;font-weight:600">'+title+' <span class="mu" style="font-weight:400" data-n="1"></span></summary>';
  return d;
 }
 function oldSections(){
  var root=document.getElementById('v');
  if(!root||tab!=='syl'||(sylSel&&sd))return;
  var today=iso(new Date()),syl=S.syl||[];
  var oldS=oldBox('oldsyl','Old syllabus'),oldD=oldBox('oldds','Old date sheets'),nS=0,nD=0;
  // syllabus: add the "Move to Old / Bring back" button and move old ones
  Array.prototype.slice.call(root.querySelectorAll('[data-sopen]')).forEach(function(b){
   var y=syl.find(function(x){return x.id===b.dataset.sopen});if(!y)return;
   var ab=document.createElement('button');ab.className='sm';ab.setAttribute('data-sarch',y.id);ab.textContent=y.arch?'Bring back':'Move to Old';
   if(b.parentNode.className==='seg')ab.style.cssText='flex:1';
   b.parentNode.appendChild(ab);
   if(y.arch){
    var row=b.closest('.row'),node=row||b.closest('.c');
    if(node){oldS.appendChild(node);nS++}
   }
  });
  // the "Completed" box: fix its count or remove it when it became empty
  Array.prototype.slice.call(root.querySelectorAll('.c')).forEach(function(c){
   var p=c.querySelector('p.mu');
   if(p&&/Completed \(/.test(p.textContent)){
    var n=c.querySelectorAll('.row').length;
    if(!n)c.remove();else p.textContent=p.textContent.replace(/\(\d+\)/,'('+n+')');
   }
  });
  // date sheets: all dates are over -> old
  Array.prototype.slice.call(root.querySelectorAll('[data-dse]')).forEach(function(b){
   var x=(S.ds||[]).find(function(z){return z.id===b.dataset.dse});
   if(x&&x.rows&&x.rows.length&&x.rows.every(function(r){return r.d<today})){
    var c=b.closest('.c');if(c){oldD.appendChild(c);nD++}
   }
  });
  var anchor=null;
  root.querySelectorAll('h2').forEach(function(h){if(!anchor&&/^Add Date Sheet/.test(h.textContent))anchor=h.closest('.c')});
  [[oldS,nS],[oldD,nD]].forEach(function(z){
   if(!z[1])return;
   z[0].querySelector('[data-n]').textContent='('+z[1]+')';
   if(anchor)root.insertBefore(z[0],anchor);else root.appendChild(z[0]);
  });
 }
 var _drawO=window.draw;
 window.draw=function(){var r=_drawO.apply(this,arguments);try{oldSections()}catch(e){}return r};
 // ---- Top bar: hide the clock, "Install App" and "Desktop mode / Phone mode" ----
 var hideSt=document.createElement('style');
 hideSt.textContent='#clk,#ib,#md{display:none!important}#sy{margin-left:0!important}';
 document.head.appendChild(hideSt);
 // the first page was drawn before this file loaded: draw it once more so all add-ons show up
 try{if(typeof draw==='function'&&!dirty)draw()}catch(e){}
})();
