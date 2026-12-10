(function(){
'use strict';
function $(id){return document.getElementById(id)}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function num(n){return Number(n||0).toLocaleString('de-DE')}
function money(n){return num(n)+' $'}
function dur(s){s=Math.max(0,Math.floor(Number(s)||0));var d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);
  if(d>0)return d+' d '+h+' h';if(h>0)return h+' h '+m+' min';return m+' min'}
function clock(s){s=Math.max(0,Math.floor(s));var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;
  return (h<10?'0':'')+h+':'+(m<10?'0':'')+m+':'+(x<10?'0':'')+x}
function dateStr(t){return t?new Date(t*1000).toLocaleDateString('de-DE'):''}
function safeUrl(u){return /^https:\/\//.test(u||'')?u:''}

var path=location.pathname;
if(!/\/$/.test(path)&&!/\.[a-z0-9]+$/i.test(path))path+='/';
var API=(window.BL_API||path.replace(/[^\/]*$/,''))+'api/';
var TOKEN=null;try{TOKEN=sessionStorage.getItem('blt')}catch(e){}
var user=null,BP=null,LB=[],SHOP=[],shopKey=null,bpTier='ALL',bpAll=false,JOBS=null,jobsAt=0,CFG={};

/* Kad je FiveM server ugašen, javni dijelovi sajta (shop, staff, poslovi, battle pass) se učitavaju iz fallback/*.json */
var FALLBACK={shop:1,staff:1,jobs:1,battlepass:1};
function api(p,opt){opt=opt||{};opt.headers=opt.headers||{};if(TOKEN)opt.headers['X-Token']=TOKEN;
  return fetch(API+p,opt).then(function(r){
    return r.json().catch(function(){var e=new Error('Server trenutno nije dostupan.');e.status=r.status||502;throw e})
     .then(function(d){if(!r.ok){var e=new Error(d&&d.error||'Greška');e.status=r.status;throw e}return d})})
   .catch(function(e){
    if(!opt.method&&FALLBACK[p]&&(!e.status||e.status>=500)){
      return fetch('fallback/'+p+'.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw e;return r.json()}).then(function(d){d.offline=true;return d})}
    if(!e.status)e.message='Server trenutno nije dostupan. Pokušaj malo kasnije.';
    throw e})}
function post(p,body){return api(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body||{})})}

/* ---------- modal ---------- */
var modal,box,btn,lastFocus=null;
function show(html){box.innerHTML='<button class="x" type="button" aria-label="Zatvori" id="cl">×</button>'+html;
  $('cl').onclick=close_;if(!modal.classList.contains('open')){lastFocus=document.activeElement;modal.classList.add('open')}
  var f=box.querySelector('input,.btn');if(f)f.focus()}
function close_(){modal.classList.remove('open');if(lastFocus&&lastFocus.focus)lastFocus.focus()}

/* ---------- status + postavke ---------- */
function ext(u){return /^https?:/.test(u)?u:'https://'+u}
function status(){api('status').then(function(d){
  CFG=d;
  $('stState').innerHTML='<span class="dot"></span>Online';
  $('stPl').textContent=d.players+' / '+d.max;countUp($('stReg'),Number(d.registered)||0);
  if(d.join){var u=d.join.replace(/^https?:\/\//,'');$('joinBtn').href='fivem://connect/'+u;$('ftJoin').href='fivem://connect/'+u;$('ftJoin').textContent='Igraj: '+u;$('copyIp').textContent='Kopiraj '+u;$('copyIp').dataset.v=u}
  if(d.tagline)$('tagline').textContent=d.tagline;
  var an=$('announce');if(d.announcement){$('announceTxt').textContent=d.announcement;an.hidden=false}else an.hidden=true;
  [['discord',['discordBtn','dcBtn2']],['tiktok',['ttBtn']],['youtube',['ytBtn2','ytChannel']]].forEach(function(p){
    p[1].forEach(function(id){var el=$(id);if(d[p[0]]){el.href=ext(d[p[0]]);el.hidden=false}else el.hidden=true})});
}).catch(function(){$('stState').innerHTML='<span class="dot off"></span>Offline';$('stPl').textContent='–';$('stReg').textContent='–'})}

/* ---------- profil / prijava ---------- */
function setUserUI(){
  btn.textContent=user?user.char:'Prijava';
  $('adminBtn').hidden=!(user&&user.admin&&user.admin.panel);
  renderBp();
}
function loadProfile(){
  if(!TOKEN){user=null;setUserUI();return Promise.resolve(false)}
  return api('profile').then(function(d){user=d;setUserUI();return true})
   .catch(function(e){if(e.status===401){TOKEN=null;try{sessionStorage.removeItem('blt')}catch(x){}}user=null;setUserUI();return false})}
function loginView(msg){
  show('<h2 id="mt">Prijava</h2><p style="color:var(--mute);margin:0">Uđi na server i upiši <b>/weblink</b> u chat. Dobiješ 6-cifreni kod koji upišeš ovdje.</p>'+
   '<input class="code" id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" aria-label="Kod iz igre">'+
   '<button class="btn main block" type="button" id="go" style="margin-top:12px">Prijavi se</button>'+
   '<div class="note'+(msg?' err':'')+'" id="msg" role="status">'+esc(msg||'Kod vrijedi 5 minuta i može se iskoristiti samo jednom.')+'</div>');
  function go(){var c=$('code').value.trim();if(!/^\d{6}$/.test(c)){$('msg').className='note err';$('msg').textContent='Upiši svih 6 cifara.';return}
    $('go').disabled=true;
    post('login',{code:c}).then(function(d){
      TOKEN=d.token;try{sessionStorage.setItem('blt',TOKEN)}catch(e){}
      return loadProfile().then(profileView)}).catch(function(e){loginView(e.message||'Server nije dostupan.')})}
  $('go').onclick=go;$('code').addEventListener('keydown',function(e){if(e.key==='Enter')go()});
}
var ST={pending:'Na čekanju',approved:'Odobreno',rejected:'Odbijeno',completed:'Isporučeno'};
function profileView(){
  if(!user){loginView();return}
  var bp=user.bp||{},cfg=BP&&BP.config,max=cfg?cfg.maxLevel:100;
  var orders=(user.orders||[]).map(function(o){return '<li><span>#'+Number(o.id)+' '+esc(o.product)+(o.note?'<br><small style="color:var(--mute)">'+esc(o.note)+'</small>':'')+'</span><b>'+esc(ST[o.status]||o.status)+'</b></li>'}).join('');
  var pj=user.phoneJob?'<div class="row"><span>Zadnja prijava za posao</span><b>'+esc(user.phoneJob.label)+'</b></div>':'';
  var adm=user.admin&&user.admin.panel?'<button class="btn main block" type="button" id="openAdm" style="margin-bottom:10px">Otvori admin panel ('+esc(user.admin.title||'Staff')+')</button>':'';
  show('<h2 id="mt">'+esc(user.char)+'</h2><div class="row"><span>Posao</span><b>'+esc(user.job)+'</b></div>'+pj+
   '<div class="stats"><div><b>'+money(user.cash)+'</b><span>Gotovina</span></div><div><b>'+money(user.bank)+'</b><span>Banka</span></div>'+
   '<div><b>'+num(user.hours)+' h</b><span>Odigrano</span></div><div><b>'+(bp.level||0)+' / '+max+'</b><span>Battle Pass nivo'+(bp.rank?' · #'+bp.rank:'')+'</span></div></div>'+
   (orders?'<p style="margin:0;font-weight:600">Moji zahtjevi</p><ul class="own">'+orders+'</ul>':'')+adm+
   '<button class="btn block" type="button" id="out">Odjavi se</button>');
  if($('openAdm'))$('openAdm').onclick=function(){close_();openAdmin()};
  $('out').onclick=function(){var t=TOKEN;if(t)fetch(API+'logout',{method:'POST',headers:{'X-Token':t}}).catch(function(){});
    user=null;TOKEN=null;try{sessionStorage.removeItem('blt')}catch(e){}setUserUI();close_()};
}

/* ---------- admin panel (isti kod kao in-game) ---------- */
function openAdmin(){
  if(!user||!user.admin||!user.admin.panel)return;
  var w=$('adminWrap');w.hidden=false;document.body.style.overflow='hidden';
  function rpc(action,data){return post('admin',{action:action,data:data||{}}).then(function(r){return r.data}).catch(function(e){
    if(e.status===401){closeAdmin();TOKEN=null;user=null;setUserUI()}throw e})}
  window.BLAdmin.mount($('adminRoot'),{rpc:rpc,me:user.admin,mode:'web',onClose:closeAdmin});
}
function closeAdmin(){$('adminWrap').hidden=true;document.body.style.overflow='';$('adminRoot').innerHTML='';
  loadNews();loadVideos();loadShop();loadStaff();status()}

/* ---------- novosti ---------- */
function loadNews(){return api('news').then(function(d){
  var n=d.news||[];$('novosti').hidden=!n.length;
  [].forEach.call(document.querySelectorAll('[data-sec=novosti]'),function(a){a.hidden=!n.length});
  $('newsGrid').innerHTML=n.map(function(p){var img=safeUrl(p.image);
    return '<article class="card post">'+(img?'<img src="'+esc(img)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'')+
     '<div class="in"><div class="meta">'+(p.pinned?'<span class="pin">★ Zakačeno</span>':'')+'<span>'+esc(dateStr(p.t))+'</span></div><h3>'+esc(p.title)+'</h3><p class="body">'+esc(p.body)+'</p></div></article>'}).join('')
 }).catch(function(){})}

/* ---------- videi ---------- */
function vplay(id,title,cls){return '<button class="vplay '+(cls||'')+'" type="button" data-yt="'+esc(id)+'" aria-label="Pokreni video: '+esc(title)+'"><img src="https://i.ytimg.com/vi/'+esc(id)+'/hqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"></button>'}
function loadVideos(){return api('videos').then(function(d){
  var v=d.videos||[];$('videi').hidden=!v.length;
  [].forEach.call(document.querySelectorAll('[data-sec=videi]'),function(a){a.hidden=!v.length});
  if(!v.length)return;
  var f=v[0],rest=v.slice(1);
  $('videoFeat').innerHTML='<div class="vfeat">'+vplay(f.yt_id,f.title)+'<div><div class="tag purple">'+(f.featured?'Istaknuto':'Najnovije')+'</div><h3>'+esc(f.title)+'</h3>'+(f.descr?'<p>'+esc(f.descr)+'</p>':'')+'<p><a class="btn ghost" target="_blank" rel="noopener" href="https://www.youtube.com/watch?v='+esc(f.yt_id)+'">Otvori na YouTube-u</a></p></div></div>';
  $('videoGrid').innerHTML=rest.map(function(x){return '<div class="vcard">'+vplay(x.yt_id,x.title)+'<h3>'+esc(x.title)+'</h3>'+(x.descr?'<p>'+esc(x.descr)+'</p>':'')+'</div>'}).join('');
 }).catch(function(){})}
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('.vplay[data-yt]');if(!b||b.classList.contains('playing'))return;
  var id=b.getAttribute('data-yt');if(!/^[\w-]{11}$/.test(id))return;
  b.classList.add('playing');b.innerHTML='<iframe src="https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&rel=0" title="YouTube video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'});

/* ---------- battle pass ---------- */
function parseDate(s){if(!s)return null;var d=new Date(String(s).replace(' ','T'));return isNaN(d)?null:d}
function loadBp(){return api('battlepass').then(function(d){BP=d;LB=d.leaderboard||[];renderBp();renderLb()}).catch(function(){
  $('bpLead').textContent='Podaci o Battle Passu trenutno nisu dostupni.';$('bpLb').innerHTML='<li><span></span><span>Rang lista trenutno nije dostupna.</span></li>'})}
function renderBp(){
  if(!BP||!BP.config){return}
  var c=BP.config,hours=Math.round(c.secondsPerLevel/3600*10)/10,r=c.rewards||[];
  var total=0;for(var i=0;i<r.length;i++)total+=Number(r[i].amount||0);
  $('bpSeason').textContent='Battle Pass · '+(c.season||'Sezona');
  $('bpLead').textContent='Svakih '+hours+' h igre otključava jedan nivo. Nagrada ('+(c.account==='bank'?'u banku':'u gotovinu')+') '+(c.autoClaim?'stiže automatski kad pređeš nivo.':'se preuzima u pauza meniju (ESC).');
  var end=parseDate(c.seasonEnd),left='';
  if(end){var ms=end-Date.now();left=ms>0?Math.ceil(ms/86400000)+' d':'Završena'}
  $('bpFacts').innerHTML=
   '<div class="fact"><b>'+c.maxLevel+'</b><span>nivoa u sezoni</span></div>'+
   '<div class="fact"><b>'+hours+' h</b><span>igre = 1 nivo</span></div>'+
   '<div class="fact"><b>'+money(total)+'</b><span>ukupno nagrada</span></div>'+
   '<div class="fact"><b>'+(left||'–')+'</b><span>'+(end&&end-Date.now()>0?'do kraja sezone':'status sezone')+'</span></div>';
  var me=$('bpMe');
  if(user&&user.bp){var p=user.bp,lvl=p.level||0,pct=lvl>=c.maxLevel?100:Math.round((p.intoLevel||0)/(p.perLevel||c.secondsPerLevel)*100);
    var nextR=r[lvl]?r[lvl].amount:0,remain=Math.max(0,(p.perLevel||c.secondsPerLevel)-(p.intoLevel||0));
    me.innerHTML='<h3>'+esc(user.char)+'</h3><div class="lvl-big"><b>'+lvl+'</b><span>/ '+c.maxLevel+' nivo'+(p.rank?' · mjesto #'+p.rank:'')+'</span></div>'+
     '<div class="bar" role="progressbar" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><i style="width:'+pct+'%"></i></div>'+
     (lvl>=c.maxLevel?'<div class="row"><span>Maksimalni nivo</span><b>Legenda</b></div>':
      '<div class="row"><span>Do nivoa '+(lvl+1)+'</span><b>'+dur(remain)+'</b></div><div class="row"><span>Sljedeća nagrada</span><b>'+money(nextR)+'</b></div>')+
     '<div class="row"><span>Ukupno odigrano</span><b>'+dur(p.playtime)+'</b></div>';
  }else{
    me.innerHTML='<h3>Tvoj napredak</h3><p style="color:var(--mute);margin:8px 0 16px">Prijavi se kodom iz igre da vidiš svoj nivo, sate i sljedeću nagradu.</p><button class="btn main block" type="button" id="bpLogin">Prijava</button>';
    $('bpLogin').onclick=function(){loginView()};
  }
  var tiers=[['ALL','Svi'],['RARE','Rare'],['EPIC','Epic'],['LEGENDARY','Legendary']];
  $('bpTabs').innerHTML=tiers.map(function(t){return '<button class="tab" type="button" role="tab" aria-selected="'+(t[0]===bpTier)+'" data-k="'+t[0]+'">'+t[1]+'</button>'}).join('');
  [].forEach.call($('bpTabs').children,function(b){b.onclick=function(){bpTier=b.dataset.k;bpAll=false;renderBp()}});
  var lvl2=user&&user.bp?user.bp.level||0:0;
  var list=r.filter(function(x){return bpTier==='ALL'||x.tier===bpTier});
  var shown=bpAll||bpTier!=='ALL'?list:list.slice(0,25);
  $('bpLevels').innerHTML=shown.map(function(x){
    var cls='lv '+esc(x.tier)+(x.level<=lvl2?' done':'')+(user&&x.level===lvl2+1?' next':'');
    return '<div class="'+cls+'"><div class="n">NIVO '+x.level+'</div><div class="r">'+money(x.amount)+'</div><div class="t">'+esc(x.tier)+'</div>'+(x.bonus?'<div class="bonus">+ '+esc(x.bonus)+'</div>':'')+'</div>'}).join('');
  var more=$('bpMore');more.hidden=!(bpTier==='ALL'&&!bpAll&&list.length>25);
  more.onclick=function(){bpAll=true;renderBp()};
}
function renderLb(){
  if(!LB.length){$('bpLb').innerHTML='<li><span></span><span style="color:var(--mute)">Još nema igrača na listi.</span></li>';return}
  $('bpLb').innerHTML=LB.map(function(p,i){return '<li><span class="pos">'+(i+1)+'</span><span>'+esc(p.name)+'</span><span class="lvt">Nivo '+Number(p.level||0)+'</span><span class="hrs">'+Math.floor((p.playtime||0)/3600)+' h</span></li>'}).join('')}

/* ---------- poslovi ---------- */
var ICONS={
 fish:'<path d="M3 12c3-5 8-6 12-3l4-2v10l-4-2c-4 3-9 2-12-3z"/><circle cx="8" cy="11" r=".6"/>',
 pick:'<path d="M14 4l6 6M4 20l9-9M9 5c3-2 7-1 10 2M5 9c-2 3-1 7 2 10"/>',
 egg:'<path d="M12 3c4 0 7 6 7 10a7 7 0 0 1-14 0c0-4 3-10 7-10z"/>',
 truck:'<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
 apple:'<path d="M12 8c-3-2-7 0-6 5 1 4 3 7 6 7s5-3 6-7c1-5-3-7-6-5zM12 8c0-2 1-4 3-5"/>',
 target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8"/>',
 job:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>'};
function loadJobs(){return api('jobs').then(function(d){JOBS=d;jobsAt=Date.now();renderJobs()}).catch(function(){
  $('jobsGrid').innerHTML='<div class="empty">Podaci o poslovima trenutno nisu dostupni.</div>'})}
function renderJobs(){
  if(!JOBS)return;
  var jobs=JOBS.jobs||[];
  $('jobLevels').innerHTML=(JOBS.payLevels||[]).map(function(l){return '<span>'+esc(l.label)+': <b>'+money(l.amount)+'</b></span>'}).join('');
  if(!jobs.length){$('jobsGrid').innerHTML='<div class="empty">Nema dostupnih poslova.</div>'}else{
   $('jobsGrid').innerHTML=jobs.map(function(j){
     var ic='<span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true">'+(ICONS[j.icon]||ICONS.job)+'</svg></span>';
     if(j.soon)return '<div class="card job soon">'+ic+'<span class="tag">Uskoro</span><h3>'+esc(j.label)+'</h3><p>Ovaj posao stiže uskoro.</p></div>';
     var pay=j.pay?'<div class="pay"><b>'+money(j.pay.amount)+'</b><small>'+esc(j.pay.label)+' plata po paketu/turi'+(j.pay.next!=null?' · promjena za <span data-next="'+Number(j.pay.next)+'">'+clock(j.pay.next)+'</span>':'')+'</small></div>':'<div class="pay"><small>Plata se određuje pri prijavi.</small></div>';
     return '<div class="card job">'+ic+'<span class="tag green">Dostupno</span><h3>'+esc(j.label)+'</h3>'+(j.location?'<div class="loc">'+esc(j.location)+'</div>':'')+'<p>'+esc(j.desc||'')+'</p>'+pay+'</div>'}).join('')}
  var esx=(JOBS.esx||[]).filter(function(j){return j.grades&&j.grades.length});
  $('esxBox').hidden=!esx.length;
  $('esxGrid').innerHTML=esx.map(function(j){return '<div class="card"><h3>'+esc(j.label)+'</h3>'+j.grades.map(function(g){return '<div class="row"><span>'+esc(g.label)+'</span><b>'+money(g.salary)+'</b></div>'}).join('')+'</div>'}).join('');
}

/* ---------- shop ---------- */
function loadShop(){return api('shop').then(function(d){SHOP=d.shop||[];
  if(!SHOP.length){$('tabs').innerHTML='';$('shopGrid').innerHTML='<div class="empty">Shop je trenutno prazan.</div>';return}
  var keep=SHOP.some(function(c){return c.key===shopKey});shopTab(keep?shopKey:SHOP[0].key)}).catch(function(){
  $('shopGrid').innerHTML='<div class="empty">Shop trenutno nije dostupan.</div>'})}
function shopTab(k){
  shopKey=k;
  $('tabs').innerHTML=SHOP.map(function(c){return '<button class="tab" type="button" role="tab" aria-selected="'+(c.key===k)+'" data-k="'+esc(c.key)+'">'+esc(c.title)+'</button>'}).join('');
  [].forEach.call($('tabs').children,function(b){b.onclick=function(){shopTab(b.dataset.k)}});
  var cat=SHOP.filter(function(c){return c.key===k})[0];if(!cat)return;
  $('shopGrid').innerHTML=cat.items.map(function(s,i){return '<div class="card">'+(cat.tag?'<span class="tag">'+esc(cat.tag)+'</span>':'')+'<h3>'+esc(s.name)+'</h3><p>'+esc(s.desc)+'</p><div class="price">'+esc(s.price)+'</div><button class="btn main" type="button" data-i="'+i+'">Kupi</button></div>'}).join('');
  [].forEach.call($('shopGrid').querySelectorAll('.btn'),function(b){b.onclick=function(){buy(cat.items[b.dataset.i])}});
}
function buy(item){
  if(item.id==null){show('<h2 id="mt">Server je offline</h2><p style="color:var(--mute)">Zahtjevi za kupovinu se šalju kad je server online. Pokušaj malo kasnije ili otvori ticket na Discordu.</p>');return}
  if(!user){loginView();return}
  show('<h2 id="mt">Slanje zahtjeva</h2><p style="color:var(--mute);margin:0">'+esc(item.name)+' · <b style="color:var(--text)">'+esc(item.price)+'</b></p>'+
   '<ol class="steps"><li>Pošalji zahtjev ispod, on se veže za tvog lika <b>'+esc(user.char)+'</b>.</li><li>Otvori ticket na Discordu i dogovori uplatu sa staffom.</li><li>Staff provjerava uplatu i aktivira paket.</li></ol>'+
   '<button class="btn main block" type="button" id="send" style="margin-top:16px">Pošalji zahtjev</button><div class="note">Ovo nije online naplata niti automatska isporuka.</div>');
  $('send').onclick=function(){this.disabled=true;
    post('orders',{itemId:item.id}).then(function(d){
      show('<h2 id="mt">Zahtjev evidentiran</h2><p style="color:var(--mute)">Broj zahtjeva <b style="color:var(--text)">#'+Number(d.orderId)+'</b>. '+esc(d.message||'')+'</p>');
      return loadProfile()}).catch(function(e){
      show('<h2 id="mt">Nije uspjelo</h2><div class="note err">'+esc(e.status===401?'Prijava je istekla. Prijavi se ponovo.':e.message||'Server nije dostupan.')+'</div>');if(e.status===401){user=null;TOKEN=null;setUserUI()}})};
}

/* ---------- staff ---------- */
function loadStaff(){return api('staff').then(function(d){
  var s=d.staff||[];$('staffGrid').innerHTML=s.map(function(m){var f=m.rank==='founder'||m.founder,hd=m.rank==='head';
    return '<div class="card person'+(f?' founder':hd?' head':'')+'"><div class="avatar">'+esc((m.name||'?').charAt(0).toUpperCase())+'</div><h3>'+esc(m.name)+'</h3><span class="role">'+esc(m.role)+'</span></div>'}).join('')
 }).catch(function(){})}

/* ---------- UI ---------- */
function initUI(){
  modal=$('modal');box=$('box');btn=$('loginBtn');
  modal.addEventListener('click',function(e){if(e.target===modal)close_()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(!$('adminWrap').hidden)closeAdmin();else close_()}});
  btn.onclick=function(){if(user)profileView();else loginView()};
  $('adminBtn').onclick=openAdmin;
  $('copyIp').onclick=function(){var b=this,v=b.dataset.v||'cfx.re/join/leml4m7',old=b.textContent;
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(v).then(function(){b.textContent='Kopirano ✓';setTimeout(function(){b.textContent=old},1800)}).catch(function(){b.textContent=v})}else{b.textContent=v}};
  var bg=$('burger'),dr=$('drawer');
  bg.onclick=function(){var o=dr.classList.toggle('open');bg.setAttribute('aria-expanded',o)};
  [].forEach.call(dr.querySelectorAll('a'),function(a){a.onclick=function(){dr.classList.remove('open');bg.setAttribute('aria-expanded','false')}});
  var secs=[].map.call(document.querySelectorAll('.links a'),function(a){return document.querySelector(a.getAttribute('href'))}).filter(Boolean);
  function setActive(id){[].forEach.call(document.querySelectorAll('.links a,.drawer a'),function(a){a.classList.toggle('active',a.getAttribute('href')==='#'+id)})}
  var tt=$('totop');tt.onclick=function(){window.scrollTo({top:0,behavior:'smooth'})};
  window.addEventListener('scroll',function(){
    tt.classList.toggle('show',window.scrollY>700);
    var cur='';secs.forEach(function(s){if(!s.hidden&&s.getBoundingClientRect().top<140)cur=s.id});setActive(cur)},{passive:true});
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(en){en.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.06});
    [].forEach.call(document.querySelectorAll('section:not(.hero) .wrap'),function(e){e.classList.add('reveal');io.observe(e)});
  }
  setInterval(function(){
    var els=document.querySelectorAll('[data-next]'),expired=false;
    [].forEach.call(els,function(el){var left=Number(el.getAttribute('data-next'))-(Date.now()-jobsAt)/1000;el.textContent=clock(left);if(left<=0)expired=true});
    if(expired&&Date.now()-jobsAt>5000)loadJobs();
  },1000);
}

function fx(){
  var c=$('fx');if(!c||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  var x=c.getContext('2d'),W,H,P=[];
  function size(){W=c.width=c.offsetWidth;H=c.height=c.offsetHeight;P=[];var n=Math.min(70,Math.floor(W/20));for(var i=0;i<n;i++)P.push({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.8+.4,v:Math.random()*.35+.1,a:Math.random()*.6+.2})}
  size();window.addEventListener('resize',size);
  (function tick(){x.clearRect(0,0,W,H);P.forEach(function(p){p.y-=p.v;if(p.y<-4){p.y=H+4;p.x=Math.random()*W}x.beginPath();x.arc(p.x,p.y,p.r,0,6.3);x.fillStyle='rgba(120,190,255,'+p.a+')';x.fill()});requestAnimationFrame(tick)})();
}
function countUp(el,to){var s=0,t0=performance.now();(function f(t){var k=Math.min(1,(t-t0)/900);el.textContent=num(Math.round(to*k));if(k<1)requestAnimationFrame(f)})(t0)}
function extras(){
  var pr=$('progress');window.addEventListener('scroll',function(){var m=document.documentElement.scrollHeight-innerHeight;pr.style.width=(m>0?scrollY/m*100:0)+'%'},{passive:true});
  document.addEventListener('mousemove',function(e){var c=e.target.closest&&e.target.closest('.card');if(!c)return;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')});
}
function start(){fx();extras();
  initUI();status();setInterval(status,30000);
  loadProfile().then(function(){loadBp();loadJobs();loadShop();loadStaff();loadNews();loadVideos()});
  setInterval(loadBp,60000);setInterval(function(){if(TOKEN)loadProfile()},60000);
  setInterval(function(){if($('adminWrap').hidden){loadNews();loadVideos();loadShop();loadStaff()}},60000);
}
window.BLApp={start:start};
})();
