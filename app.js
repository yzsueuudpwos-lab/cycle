(function(){
'use strict';
var API='https://mac-mini.taild7e31a.ts.net/focus/api';
var KEY='yueyun_v1';
var $=function(s,r){return (r||document).querySelector(s)};
var $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var RM=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- 日期工具（以「天數」運算，避免時區問題） ---------- */
function toDay(s){var p=s.split('-');return Math.round(Date.UTC(+p[0],+p[1]-1,+p[2])/864e5)}
function fromDay(n){var d=new Date(n*864e5);return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0')}
function todayDay(){var d=new Date();return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)}
function mdLabel(n){var d=new Date(n*864e5);return (d.getUTCMonth()+1)+'/'+d.getUTCDate()}

/* ---------- 資料 ---------- */
function blank(){return {v:1,periods:[],logs:{},settings:{auto:true,cycle:28,period:5}}}
function load(){try{var s=JSON.parse(localStorage.getItem(KEY));if(s&&Array.isArray(s.periods)){s.logs=s.logs||{};s.settings=Object.assign({auto:true,cycle:28,period:5},s.settings||{});return s}}catch(e){}return blank()}
var S=load();
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('儲存空間不足')}}
function sortP(){S.periods.sort(function(a,b){return a.start<b.start?-1:a.start>b.start?1:0})}

/* ---------- 計算核心 ---------- */
function mean(a){return a.reduce(function(x,y){return x+y},0)/a.length}
function compute(state,today){
  var st=state||S, T=today==null?todayDay():today;
  var ps=st.periods.slice().sort(function(a,b){return a.start<b.start?-1:1});
  var starts=ps.map(function(p){return toDay(p.start)});
  var cycles=[];
  for(var i=1;i<starts.length;i++){var c=starts[i]-starts[i-1];if(c>=18&&c<=60)cycles.push(c)}
  var recent=cycles.slice(-6);
  var cycle=+st.settings.cycle||28, period=+st.settings.period||5, auto=false;
  if(st.settings.auto!==false&&recent.length>=1){cycle=Math.round(mean(recent));auto=true}
  var plens=[];
  ps.forEach(function(p){if(p.end){var l=toDay(p.end)-toDay(p.start)+1;if(l>=1&&l<=14)plens.push(l)}});
  plens=plens.slice(-6);
  if(st.settings.auto!==false&&plens.length>=1)period=Math.round(mean(plens));
  var r={cycle:cycle,period:period,auto:auto,count:ps.length,cycles:cycles,recent:recent,today:T,hasData:ps.length>0};
  if(!ps.length)return r;
  var last=ps[ps.length-1], ls=toDay(last.start);
  r.lastStart=ls;
  var active=false,dayN=0;
  if(last.end){var le=toDay(last.end);if(T>=ls&&T<=le){active=true}}
  else if(T>=ls&&T-ls<14){active=true}
  if(active)dayN=T-ls+1;
  r.active=active;r.dayN=dayN;
  r.next=ls+cycle; r.ovu=r.next-14; r.fertS=r.ovu-5; r.fertE=r.ovu+1;
  r.daysToNext=r.next-T;
  // 預測多個週期供月曆使用（之後 3 次）
  r.preds=[];
  for(var k=1;k<=4;k++){var n=ls+cycle*k;r.preds.push({start:n,end:n+period-1,ovu:n-14,fs:n-14-5,fe:n-14+1})}
  // 本次/上次之易孕期（已過）也標示，便於回顧
  r.pastFert=[{ovu:ls+cycle-14-0,fs:ls-0,fe:ls}].slice(0,0);
  var phase,cls;
  if(active){phase='經期中';cls=''}
  else if(T<r.fertS){phase='濾泡期';cls='lime'}
  else if(T<=r.fertE){phase='排卵易孕期';cls='lav'}
  else{phase='黃體期';cls='pink'}
  if(T>r.next){phase='經期延後';cls='pink'}
  r.phase=phase;r.phaseCls=cls;
  r.late=T>r.next&&!active?T-r.next:0;
  return r;
}

/* ---------- 狀態環 ---------- */
var ringFg=$('#ringFg'),rNum=$('#rNum');
var shown=0;
function countTo(el,to,dur){
  var from=shown;shown=to;
  if(RM||from===to){el.textContent=to;return}
  var t0=performance.now();dur=dur||700;
  (function f(t){var p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);el.textContent=Math.round(from+(to-from)*e);if(p<1)requestAnimationFrame(f)})(t0);
}
function renderHero(){
  var c=compute();
  var label=$('#rLabel'),unit=$('#rUnit'),sub=$('#rSub'),ph=$('#phase'),hint=$('#hint'),btn=$('#btnToggle');
  hint.hidden=true;ph.hidden=true;
  if(!c.hasData){
    label.textContent='歡迎使用';rNum.textContent='—';shown=0;unit.textContent='';sub.textContent='記下第一次經期開始吧';
    ringFg.setAttribute('stroke-dasharray','0 100');btn.textContent='經期今天來了';return;
  }
  ph.hidden=false;ph.textContent=c.phase;ph.className='phase '+c.phaseCls;
  var pct;
  if(c.active){
    label.textContent='經期第';countTo(rNum,c.dayN);unit.textContent='天';
    sub.textContent='預計約 '+c.period+' 天結束';pct=Math.min(100,c.dayN/c.period*100);
    btn.textContent='經期結束了';ringFg.style.stroke='';
  }else if(c.late>0){
    label.textContent='已比預計晚';countTo(rNum,c.late);unit.textContent='天';
    sub.textContent='預計是 '+mdLabel(c.next)+'，來了就按下面按鈕';pct=100;btn.textContent='經期今天來了';
  }else{
    label.textContent='距離下次經期還有';countTo(rNum,c.daysToNext);unit.textContent='天';
    sub.textContent='預計 '+mdLabel(c.next)+'・排卵日約 '+mdLabel(c.ovu);
    pct=Math.max(2,Math.min(100,(c.cycle-c.daysToNext)/c.cycle*100));btn.textContent='經期今天來了';
    if(c.daysToNext<=3){hint.hidden=false;hint.textContent='🩸 快來囉，記得備妥衛生用品喔'}
  }
  ringFg.setAttribute('stroke-dasharray',pct.toFixed(1)+' 100');
  ringFg.style.stroke=c.phaseCls==='lav'?'#9A80E0':'';
}

/* ---------- 月曆 ---------- */
var view=(function(){var d=new Date();return {y:d.getFullYear(),m:d.getMonth()}})();
function dayClass(n,c){
  var cls=[];
  S.periods.forEach(function(p){
    var s=toDay(p.start),e=p.end?toDay(p.end):null;
    if(e===null){e=(c.hasData&&p===S.periods[S.periods.length-1]&&c.active)?Math.max(todayDay(),s):s}
    if(n>=s&&n<=e)cls.push('period');
  });
  if(c.hasData){
    c.preds.forEach(function(p){
      if(n>=p.start&&n<=p.end&&!cls.length)cls.push('pred');
      if(n>=p.fs&&n<=p.fe){cls.push('fert');if(n===p.fs)cls.push('fs');if(n===p.fe)cls.push('fe')}
      if(n===p.ovu)cls.push('ovu');
    });
    // 由最近一次紀錄推得「當前週期」的排卵/易孕期（若尚在未來）已含於 preds 的下一個週期
    // 同時顯示本週期（上次經期開始後）的排卵與易孕期
    var cur={ovu:c.lastStart+c.cycle-14};
    // 本週期以預計來潮日回推，與 preds[0] 相同，故不重複
  }
  if(S.logs[fromDay(n)])cls.push('log');
  return cls;
}
function renderCal(){
  var c=compute(),T=todayDay();
  $('#calTitle').textContent=view.y+' 年 '+(view.m+1)+' 月';
  var first=Math.round(Date.UTC(view.y,view.m,1)/864e5),dow=new Date(first*864e5).getUTCDay();
  var dim=new Date(Date.UTC(view.y,view.m+1,0)).getUTCDate();
  var h='';
  for(var i=0;i<42;i++){
    var n=first-dow+i;
    if(i>=35&&new Date(n*864e5).getUTCMonth()!==view.m)break;
    var d=new Date(n*864e5),out=d.getUTCMonth()!==view.m;
    var cls=dayClass(n,c);
    if(n===T)cls.push('today');if(out)cls.push('out');
    h+='<button class="d '+cls.join(' ')+'" data-d="'+n+'" aria-label="'+fromDay(n)+'"><span>'+d.getUTCDate()+'</span></button>';
  }
  $('#grid').innerHTML=h;
}
function shiftMonth(k){
  var g=$('#grid');g.style.setProperty('--sx',(k>0?-14:14)+'px');g.classList.add('sw');
  setTimeout(function(){view.m+=k;if(view.m<0){view.m=11;view.y--}if(view.m>11){view.m=0;view.y++}renderCal();g.style.setProperty('--sx',(k>0?14:-14)+'px');g.classList.add('sw');void g.offsetWidth;g.classList.remove('sw')},RM?0:130);
}

/* ---------- 統計 ---------- */
function renderStats(){
  var c=compute();
  $('#stCycle').textContent=c.cycle;$('#stPeriod').textContent=c.period;$('#stCount').textContent=c.count;
  var bars=$('#bars'),arr=c.cycles.slice(-6),h='';
  if(!arr.length){bars.innerHTML='';$('#statNote').textContent=c.count<2?'再記錄一次經期，就能算出屬於你的平均週期；目前使用預設 '+c.cycle+' 天。':'';return}
  var mx=Math.max.apply(null,arr.concat([c.cycle]))+4;
  arr.forEach(function(v,i){h+='<div class="bar'+(i===arr.length-1?' cur':'')+'"><b>'+v+'</b><i data-h="'+Math.round(v/mx*80)+'"></i></div>'});
  bars.innerHTML=h;
  requestAnimationFrame(function(){requestAnimationFrame(function(){$$('.bar i',bars).forEach(function(e){e.style.height=e.dataset.h+'px'})})});
  $('#statNote').textContent='最近 '+arr.length+' 次週期長度（天）；週期小於 18 或大於 60 天的紀錄不列入平均。';
}
function renderAll(){renderHero();renderCal();renderStats()}

/* ---------- 微互動：波紋、粒子、打勾、震動 ---------- */
function haptic(ms){try{navigator.vibrate&&navigator.vibrate(ms||10)}catch(e){}}
document.addEventListener('pointerdown',function(e){
  var b=e.target.closest&&e.target.closest('[data-ripple]');if(!b||RM)return;
  var r=b.getBoundingClientRect(),s=Math.max(r.width,r.height)*2.2,el=document.createElement('span');
  el.className='rip';el.style.cssText='width:'+s+'px;height:'+s+'px;left:'+(e.clientX-r.left-s/2)+'px;top:'+(e.clientY-r.top-s/2)+'px';
  b.appendChild(el);setTimeout(function(){el.remove()},600);haptic(6);
});
function burst(){
  if(RM)return;
  var cols=['#E5576B','#B9A3E8','#C9E86B','#F5B83D'],cx=innerWidth/2,cy=innerHeight/2;
  for(var i=0;i<14;i++){
    var p=document.createElement('i');p.className='pt';p.style.background=cols[i%4];p.style.left=cx+'px';p.style.top=cy+'px';document.body.appendChild(p);
    var a=Math.PI*2*i/14,d=70+Math.random()*50;
    p.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:'translate('+Math.cos(a)*d+'px,'+Math.sin(a)*d+'px) scale(.2)',opacity:0}],{duration:650,easing:'cubic-bezier(.2,.8,.3,1)'}).onfinish=(function(q){return function(){q.remove()}})(p);
  }
}
function doneMark(cb){
  var d=$('#done');d.hidden=false;var s=d.firstElementChild;s.style.animation='none';void s.getBoundingClientRect();s.style.animation='';
  var path=$('path',d);path.style.animation='none';void path.getBoundingClientRect();path.style.animation='';
  burst();haptic([12,30,12]);setTimeout(function(){d.hidden=true;cb&&cb()},RM?200:750);
}
var tt;function toast(m){var t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(function(){t.classList.remove('on')},2000)}

/* ---------- 彈窗：從觸發鈕展開 0.35s 回彈 / 關閉 0.15s ---------- */
var openModalEl=null;
function openModal(m,trigger){
  m.hidden=false;m.classList.remove('closing');
  var card=m.firstElementChild;
  var tr=trigger&&trigger.getBoundingClientRect?trigger.getBoundingClientRect():{left:innerWidth/2,top:innerHeight/2,width:0,height:0};
  var tx=tr.left+tr.width/2,ty=tr.top+tr.height/2;
  card.style.transformOrigin='0 0';
  var cr=card.getBoundingClientRect();
  card.style.transformOrigin=(tx-cr.left)+'px '+(ty-cr.top)+'px';
  void m.offsetWidth;m.classList.add('show');openModalEl=m;
}
function closeModal(m,cb){
  m=m||openModalEl;if(!m||m.hidden)return;
  m.classList.add('closing');m.classList.remove('show');
  setTimeout(function(){m.hidden=true;m.classList.remove('closing');if(openModalEl===m)openModalEl=null;cb&&cb()},RM?0:150);
}
$$('.modal').forEach(function(m){
  m.addEventListener('pointerdown',function(e){if(e.target===m)closeModal(m)});
  $$('[data-close]',m).forEach(function(b){b.addEventListener('click',function(){closeModal(m)})});
});
document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(openModalEl)closeModal();else closeSheet()}});

/* ---------- 紀錄動作 ---------- */
function addPeriod(start,end){
  var ex=S.periods.filter(function(p){return p.start===start})[0];
  if(ex){if(end)ex.end=end}else S.periods.push({start:start,end:end||null});
  sortP();save();
}
$('#btnToggle').addEventListener('click',function(){
  var c=compute(),t=fromDay(todayDay());
  if(c.hasData&&c.active){
    var last=S.periods[S.periods.length-1];last.end=t;save();
  }else addPeriod(t,null);
  doneMark(function(){renderAll();view=(function(){var d=new Date();return {y:d.getFullYear(),m:d.getMonth()}})();renderCal()});
});

/* 當日紀錄 */
var dayKey=null;
function setChips(box,vals,single){$$('button',box).forEach(function(b){var v=b.dataset.v||b.textContent;b.classList.toggle('on',vals.indexOf(v)>-1)})}
$$('.chips').forEach(function(box){
  box.addEventListener('click',function(e){
    var b=e.target.closest('button');if(!b)return;haptic(8);
    if(box.classList.contains('single')){var was=b.classList.contains('on');$$('button',box).forEach(function(x){x.classList.remove('on')});if(!was)b.classList.add('on')}
    else b.classList.toggle('on');
  });
});
function getChips(box){return $$('button.on',box).map(function(b){return b.dataset.v||b.textContent})}
$('#grid').addEventListener('click',function(e){
  var b=e.target.closest('.d');if(!b)return;
  var n=+b.dataset.d;dayKey=fromDay(n);
  var lg=S.logs[dayKey]||{};
  var d=new Date(n*864e5);
  $('#dayTitle').textContent=(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日 紀錄';
  setChips($('#flowChips'),lg.flow?[lg.flow]:[]);setChips($('#symChips'),lg.symptoms||[]);setChips($('#moodChips'),lg.mood?[lg.mood]:[]);
  $('#dayNote').value=lg.note||'';
  openModal($('#mDay'),b);
});
$('#daySave').addEventListener('click',function(){
  var f=getChips($('#flowChips'))[0]||null,sy=getChips($('#symChips')),mo=getChips($('#moodChips'))[0]||null,nt=$('#dayNote').value.trim();
  if(!f&&!sy.length&&!mo&&!nt)delete S.logs[dayKey];else S.logs[dayKey]={flow:f,symptoms:sy,mood:mo,note:nt};
  save();closeModal($('#mDay'),function(){doneMark(renderAll)});
});
$('#dayStart').addEventListener('click',function(){
  if(toDay(dayKey)>todayDay()){toast('還沒到的日子不能設成經期開始喔');return}
  addPeriod(dayKey,null);closeModal($('#mDay'),function(){doneMark(renderAll)});
});
/* 注音 IME 友善：選字中的 Enter 不送出 */
$('#dayNote').addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();$('#daySave').click()}});

/* 補記 */
function renderPlist(){
  var h='';S.periods.slice().reverse().forEach(function(p){h+='<div class="it"><span>'+p.start+(p.end?' ～ '+p.end:'（進行中）')+'</span><button data-del="'+p.start+'">刪除</button></div>'});
  $('#plist').innerHTML=h||'<div class="note">還沒有紀錄</div>';
}
$('#btnBackfill').addEventListener('click',function(e){
  var t=fromDay(todayDay());$('#bkStart').max=t;$('#bkEnd').max=t;$('#bkStart').value='';$('#bkEnd').value='';$('#bkMsg').textContent='';
  renderPlist();openModal($('#mBack'),e.currentTarget);
});
$('#plist').addEventListener('click',function(e){
  var b=e.target.closest('[data-del]');if(!b)return;
  S.periods=S.periods.filter(function(p){return p.start!==b.dataset.del});save();renderPlist();renderAll();toast('已刪除');
});
$('#bkSave').addEventListener('click',function(){
  var s=$('#bkStart').value,e=$('#bkEnd').value,m=$('#bkMsg');
  if(!s){m.textContent='請選擇開始日';return}
  if(toDay(s)>todayDay()){m.textContent='開始日不能是未來的日期';return}
  if(e&&toDay(e)<toDay(s)){m.textContent='結束日不能早於開始日';return}
  if(e&&toDay(e)-toDay(s)>13){m.textContent='經期超過 14 天，請確認日期';return}
  addPeriod(s,e||null);closeModal($('#mBack'),function(){doneMark(renderAll)});
});

/* 設定 */
$('#btnSettings').addEventListener('click',function(e){
  $('#swAuto').checked=S.settings.auto!==false;$('#setCycle').value=S.settings.cycle;$('#setPeriod').value=S.settings.period;
  openModal($('#mSet'),e.currentTarget);
});
$('#swAuto').addEventListener('change',function(){haptic(15)});
$$('[data-step]').forEach(function(b){b.addEventListener('click',function(){
  var p=b.dataset.step.split(':'),el=p[0]==='cycle'?$('#setCycle'):$('#setPeriod');
  var lo=p[0]==='cycle'?18:1,hi=p[0]==='cycle'?60:14;el.value=Math.max(lo,Math.min(hi,(+el.value||0)+(+p[1])));
})});
$('#setSave').addEventListener('click',function(){
  var c=Math.max(18,Math.min(60,+$('#setCycle').value||28)),p=Math.max(1,Math.min(14,+$('#setPeriod').value||5));
  S.settings={auto:$('#swAuto').checked,cycle:c,period:p};save();
  closeModal($('#mSet'),function(){doneMark(renderAll)});
});

/* 備份 */
$('#btnBackup').addEventListener('click',function(e){$('#bkMsg2').textContent='';resetClear();openModal($('#mBk'),e.currentTarget)});
$('#bkExport').addEventListener('click',function(){
  var blob=new Blob([JSON.stringify(S,null,1)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download='yueyun-backup-'+fromDay(todayDay())+'.json';document.body.appendChild(a);a.click();a.remove();
  $('#bkMsg2').className='msg ok';$('#bkMsg2').textContent='已匯出備份檔';
});
$('#bkFile').addEventListener('change',function(e){
  var f=e.target.files[0],m=$('#bkMsg2');if(!f)return;
  var r=new FileReader();r.onload=function(){
    try{
      var d=JSON.parse(r.result);if(!d||!Array.isArray(d.periods))throw 0;
      d.periods=d.periods.filter(function(p){return p&&/^\d{4}-\d{2}-\d{2}$/.test(p.start)&&(!p.end||/^\d{4}-\d{2}-\d{2}$/.test(p.end))});
      S=Object.assign(blank(),d);S.logs=d.logs||{};S.settings=Object.assign({auto:true,cycle:28,period:5},d.settings||{});sortP();save();renderAll();
      m.className='msg ok';m.textContent='已還原 '+S.periods.length+' 筆經期紀錄';
    }catch(x){m.className='msg';m.textContent='這個檔案格式不正確'}
  };r.readAsText(f);e.target.value='';
});
var clr=false;
function resetClear(){clr=false;$('#bkClear').textContent='清除全部紀錄'}
$('#bkClear').addEventListener('click',function(){
  if(!clr){clr=true;this.textContent='再點一次確認清除（無法復原）';return}
  S=blank();save();resetClear();renderAll();$('#bkMsg2').className='msg ok';$('#bkMsg2').textContent='已清除全部紀錄';
});

/* ---------- 許願抽屜 ---------- */
var sheet=$('#sheet'),pane='wish',rating=0,catMode='wish';
(function(){
  var box=$('#catSeg'); if(!box) return;
  var orig={wt:$('#wTitle').getAttribute('placeholder'),wb:$('#wBody').getAttribute('placeholder'),wc:$('#wContact').getAttribute('placeholder'),ws:$('#wSend').textContent};
  function setCat(c){
    catMode=c==='collab'?'collab':'wish'; var col=catMode==='collab';
    $$('#catSeg [data-cat]').forEach(function(b){var on=b.dataset.cat===catMode;b.setAttribute('aria-selected',on?'true':'false');b.style.background=on?'#fff':'none';b.style.boxShadow=on?'0 2px 8px rgba(0,0,0,.08)':'none'});
    $('#seg').hidden=col;
    if(col){ setPane('wish');
      $('#wTitle').setAttribute('placeholder','合作洽談留言（一句話）');
      $('#wBody').setAttribute('placeholder','想討論客製網站、AI 自動化、異業合作或其他商業想法，歡迎留言…');
      $('#wContact').setAttribute('placeholder','聯絡方式（建議填寫 LINE ID、電話或 Email，方便我們聯繫您）');
      $('#wSend').textContent='送出合作留言 🤝';
    } else {
      $('#wTitle').setAttribute('placeholder',orig.wt);$('#wBody').setAttribute('placeholder',orig.wb);$('#wContact').setAttribute('placeholder',orig.wc);$('#wSend').textContent=orig.ws;
    }
    $('#sMsg').textContent='';
  }
  box.addEventListener('click',function(e){var b=e.target.closest('[data-cat]');if(b){haptic(8);setCat(b.dataset.cat)}});
  window.__cycleSetCat=setCat;
})();
function openSheet(){if(window.__cycleSetCat)window.__cycleSetCat('wish');sheet.hidden=false;sheet.classList.remove('closing');void sheet.offsetWidth;sheet.classList.add('show');$('#sMsg').textContent=''}
function closeSheet(){if(sheet.hidden)return;sheet.classList.add('closing');sheet.classList.remove('show');setTimeout(function(){sheet.hidden=true;sheet.classList.remove('closing');$('.sheet',sheet).style.transform=''},RM?0:150)}
$('#btnWish').addEventListener('click',openSheet);
$$('[data-sclose]').forEach(function(e){e.addEventListener('click',closeSheet)});
function setPane(p){
  pane=p;var ix=['wish','fb','wall'].indexOf(p);$('#seg i').style.transform='translateX('+ix*100+'%)';
  $$('#seg button').forEach(function(b){b.classList.toggle('on',b.dataset.p===p)});
  $$('.pane',sheet).forEach(function(x){x.hidden=x.dataset.pane!==p});$('#sMsg').textContent='';
  if(p==='wall')loadWall();
}
$('#seg').addEventListener('click',function(e){var b=e.target.closest('button');if(b){haptic(8);setPane(b.dataset.p)}});
/* 往下拖曳把手關閉 */
(function(){
  var h=$('#handle'),sh=$('.sheet',sheet),y0=null,dy=0;
  h.addEventListener('pointerdown',function(e){y0=e.clientY;h.setPointerCapture(e.pointerId);sh.style.transition='none'});
  h.addEventListener('pointermove',function(e){if(y0===null)return;dy=Math.max(0,e.clientY-y0);sh.style.transform='translateY('+dy+'px)'});
  h.addEventListener('pointerup',function(){if(y0===null)return;y0=null;sh.style.transition='';if(dy>90)closeSheet();else sh.style.transform='';dy=0});
})();
$$('#stars button').forEach(function(b,i){b.addEventListener('click',function(){rating=i+1;haptic(8);$$('#stars button').forEach(function(x,j){x.classList.toggle('on',j<rating)})})});
function post(path,body){return fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'失敗');return j})})}
function sendFb(kind,title,content,nick,contact,rate,btn){
  var m=$('#sMsg');m.className='msg';
  if($('#wHp')&&$('#wHp').value)return;
  if(!title&&!content){m.textContent='請先寫點內容喔';return}
  var parts=[];
  if(kind==='feedback')parts.push('【建議】');
  if(title)parts.push(title);
  if(content)parts.push(content);
  if(rate)parts.push('評分：'+rate+'/5');
  if(nick)parts.push('（'+nick+'）');
  var wishText=parts.join('\n').trim().slice(0,1000);
  btn.disabled=true;
  window.YZSU_SHARED_WISH.submitWish({site:'月韻經期小幫手',siteUrl:window.location.href,wish:wishText,contact:contact||'',category:catMode}).then(function(){
    btn.disabled=false;doneMark();$('#wTitle').value=$('#wBody').value=$('#fBody').value='';
    if($('#wContact'))$('#wContact').value='';if($('#fContact'))$('#fContact').value='';
    rating=0;$$('#stars button').forEach(function(x){x.classList.remove('on')});
    m.className='msg ok';m.textContent=catMode==='collab'?'收到你的合作洽談留言了！宇智速會盡快聯繫你。':'已送進宇智速共用許願池，謝謝你！🙌';
  }).catch(function(){btn.disabled=false;m.textContent='送出失敗，請稍後再試，或直接點下方按鈕加官方 LINE'});
}
$('#wSend').addEventListener('click',function(){sendFb('wish',$('#wTitle').value.trim(),$('#wBody').value.trim(),$('#wNick').value.trim(),($('#wContact')?$('#wContact').value.trim():''),0,this)});
$('#fSend').addEventListener('click',function(){sendFb('feedback','',$('#fBody').value.trim(),$('#fNick').value.trim(),($('#fContact')?$('#fContact').value.trim():''),rating,this)});
var voted=[];try{voted=JSON.parse(localStorage.getItem('yueyun_voted')||'[]')}catch(e){}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function loadWall(){
  var w=$('#wall');
  window.YZSU_SHARED_WISH.loadPublicWishes('月韻經期小幫手').then(function(a){
    if(!a.length){w.innerHTML='<p class="note">還沒有公開的許願，當第一個吧！</p>';return}
    w.innerHTML=a.map(function(x){return '<div class="w"><div class="t">'+esc(x.wish)+(x.reply?'<small>宇智速回覆：'+esc(x.reply)+'</small>':'')+'</div></div>'}).join('');
  }).catch(function(){w.innerHTML='<p class="note">暫時連不上許願牆，晚點再看看</p>'});
}
$('#wall').addEventListener('click',function(e){
  var b=e.target.closest('[data-v]');if(!b)return;var id=+b.dataset.v;
  if(voted.indexOf(id)>-1){toast('你已經投過囉');return}
  post('/wishes/'+id+'/vote',{}).then(function(j){voted.push(id);localStorage.setItem('yueyun_voted',JSON.stringify(voted));
    var n=parseInt(b.textContent.replace(/\D/g,''),10)||0;b.textContent='👍 '+(j.votes||n+1);b.classList.add('v');haptic(10)}).catch(function(x){toast(x.message||'投票失敗')});
});

/* ---------- 造訪人次（失敗靜默） ---------- */
(function(){
  function show(n){var v=$('#visit'),el=$('#visitN');v.hidden=false;
    if(RM){el.textContent=n.toLocaleString();return}
    var t0=performance.now();(function f(t){var p=Math.min(1,(t-t0)/900),e=1-Math.pow(1-p,3);el.textContent=Math.round(n*e).toLocaleString();if(p<1)requestAnimationFrame(f)})(t0)}
  fetch(API+'/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({site:'cycle'})})
    .then(function(r){return r.json()}).then(function(j){if(j&&j.ok&&typeof j.total==='number')show(j.total)}).catch(function(){});
})();

/* ---------- PWA ---------- */
if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){navigator.serviceWorker.register('sw.js').catch(function(){})}
(function(){
  var bar=$('#install'),dp=null;
  if(localStorage.getItem('yueyun_noinstall')||matchMedia('(display-mode: standalone)').matches||navigator.standalone)return;
  function show(){bar.hidden=false}
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();dp=e;$('#installGo').hidden=false;setTimeout(show,2500)});
  if(/iphone|ipad|ipod/i.test(navigator.userAgent)){$('#installTxt').textContent='📲 點 Safari 的「分享」→「加入主畫面」';setTimeout(show,3500)}
  $('#installGo').addEventListener('click',function(){if(dp){dp.prompt();bar.hidden=true}});
  $('#installX').addEventListener('click',function(){bar.hidden=true;localStorage.setItem('yueyun_noinstall','1')});
})();

$('#prevM').addEventListener('click',function(){shiftMonth(-1)});
$('#nextM').addEventListener('click',function(){shiftMonth(1)});
window.YY={compute:compute,toDay:toDay,fromDay:fromDay};
renderAll();
})();
