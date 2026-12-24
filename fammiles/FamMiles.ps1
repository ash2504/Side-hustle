param([switch]$Check)
$ErrorActionPreference='Stop'
$base='http://127.0.0.1:18474/'
function Read-PaceDay($date){
 $path=Join-Path $env:LOCALAPPDATA 'PaceLocal\history.json'
 if(!(Test-Path $path)){return 'null'}
 $p=[IO.File]::ReadAllText($path)|ConvertFrom-Json
 $r=$p.days.$date
 if($null -eq $r.Steps){return 'null'}
 @{date=$date;steps=$r.Steps;minutes=$r.'Active minutes';calories=$r.Calories;sync=$p.sync;through=$p.through}|ConvertTo-Json -Compress
}
$page=@'
<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<title>FamMiles · Family trip</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:1180px;padding:0 4% 56px;background:#f6f5ec;color:#143d3a;font:16px/1.45 'Segoe UI',sans-serif}header,.row,nav{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}header{padding:24px 0;border-bottom:1px solid #cedad0}b.logo{font:bold 29px Georgia;letter-spacing:-1px}b.logo i{color:#cd4e29}button,input,.btn{font:inherit;color:inherit;padding:9px 14px;background:white;border:1px solid #c5d4cb;border-radius:12px;cursor:pointer}button:hover,.btn:hover{box-shadow:0 0 0 2px #248570}.primary{color:white;background:#12574d;border-color:#12574d}h1{font: bold clamp(32px,5vw,56px)/1 Georgia;letter-spacing:-1.6px;margin:14px 0}h2{font: bold 25px Georgia;margin:0}small,footer{color:#526f6a;font-size:13px}.tag{font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase}.hero{margin:28px 0 18px}#map{height:clamp(270px,32vw,364px);position:relative;overflow:hidden;background:linear-gradient(135deg,#dee8c9,#c5e4dd);border-radius:22px 22px 0 0;touch-action:pan-y}#map img{position:absolute;width:256px;height:256px;opacity:.77}svg,#tiles{position:absolute;inset:0;width:100%;height:100%}#controls{position:absolute;top:12px;right:12px;display:flex;gap:5px}#credit{position:absolute;bottom:0;right:0;color:#173b35;background:#fff;padding:3px;font-size:11px}.panel{padding:22px;border-radius:0 0 22px 22px;background:#103f3c;color:white}.panel small{color:#d3e9e2}.panel strong{font-size:30px}progress{width:100%;height:12px;border:0;display:block;margin:14px 0}progress::-webkit-progress-bar{background:#396963;border-radius:8px}progress::-webkit-progress-value{background:#ffbb54;border-radius:8px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:16px;margin:16px 0}article,dialog{border:1px solid #d8dfd1;background:#fffefa;border-radius:20px;padding:20px;color:inherit}article strong{font-size:23px}.avatar{font-size:31px;background:#fbe2bf;border-radius:50%;padding:6px}article+article .avatar{background:#cdece1}.stats{padding:15px 0;border-block:1px solid #e4e8df;margin:15px 0}.stats small{display:block}.stats strong{font-size:19px}dialog{width:min(440px,94%)}dialog::backdrop{background:#102d2b88}form label{display:block;margin:11px 0;font-size:14px}form input{width:100%;margin-top:4px}#msg{min-height:22px;font-size:14px;margin:10px 0}summary{cursor:pointer}footer{margin-top:22px}a{color:inherit}#stamps{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0}#stamps button{background:#e2edd4;border:2px dashed #7fa58c}#stamps button:disabled{background:transparent;opacity:.65;cursor:default}#fact{margin:8px 0}input[type=date]{max-width:100%}
</style>
<header><b class=logo>⛰ Fam<i>Miles</i></b><nav><input aria-label="Trip date" id=date type=date><button id=refresh class=primary>↻ Check now</button></nav></header>
<style>
#checks{display:flex;align-items:center;gap:10px 24px;flex-wrap:wrap;padding:14px 0;border-bottom:1px solid #cedad0;font-size:14px}
#state{border-radius:18px;background:#d6ebdf;color:#12574d;padding:6px 12px;font-weight:600}
#state.warn,#offline{background:#ffe7c7;color:#80400d}
#offline{padding:6px 12px;border-radius:12px}
#checks small{display:block}
</style>
<div id=checks>
<span id=state role=status>Checking PACE…</span>
<div><small>Last successful check</small><span id=checked>—</span></div>
<div><small>Last PACE refresh</small><span id=synced>—</span></div>
<div><small>Automatic check</small>Every 2 minutes</div>
<span id=offline hidden>Offline · Local checks still work</span>
</div>
<div class=hero><span class=tag>Family day trip &nbsp; / &nbsp; England</span><h1>London to Windsor</h1><small>Two travellers · One shared route · Daily test</small></div>
<div id=map><div id=tiles></div><svg id=route role=img aria-label="Family progress from London to Windsor"></svg>
<div id=controls><button id=minus aria-label="Zoom out">−</button><button id=fit>Fit</button><button id=plus aria-label="Zoom in">+</button></div>
<a id=credit target=_blank rel=noopener href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></div>
<div class=panel><div class=row><strong id=total></strong><span id=next></span></div><progress id=bar aria-label="Journey progress"></progress><div class=row><small id=remain></small><small id=percent></small></div></div>
<div id=msg role=status></div>
<h2>Our travellers</h2><div class=grid id=members></div>
<article><h2>Family passport</h2><div id=stamps></div><div id=fact></div></article>
<footer><details><summary>How to test with two Garmin watches</summary>
<p>Sync both watches. In PACE, select Refresh Data. FamMiles checks every two minutes while open. Select Check now for an immediate update. This reads the saved daily totals for the first traveller. It does not contact Garmin. Choose the same calendar date on both accounts.</p>
<p>For the second traveller, select Add totals. Enter the daily count from Garmin Connect with their permission. Each save replaces that traveller’s entry for the date. A second user with their own local copy can export their daily steps and send you that file for import. Keep passwords and API keys private.</p>
<p>Each 1,000 steps adds 1 virtual km. Each 10 minutes of cycling, swimming or strength work adds 1 km. Enter only time that did not earn steps. General active minutes do not earn extra distance. The route joins landmarks with straight lines. Each date has its own test journey.</p>
<p>Manual records stay in this browser profile. Export files contain only the selected fields for one day. Map tiles come from OpenStreetMap. No activity values are sent to the map service.</p></details></footer>
<dialog id=editor><form id=form><h2 id=title></h2><p id=day></p>
<label>Steps<input id=steps required type=number min=0 max=500000></label>
<label>Active minutes (optional)<input id=minutes type=number min=0 max=1440></label>
<label>Calories (optional, share with permission)<input id=calories type=number min=0 max=100000 step=any></label>
<label>Extra minutes without steps (cycling, swimming or strength)<input id=extra type=number min=0 max=1440 value=0></label>
<small>Use the daily total. Saving replaces the previous entry for this date.</small>
<div class=row style="margin-top:15px"><button type=button id=cancel>Cancel</button><button class=primary>Save totals</button></div></form></dialog>
<input id=file type=file accept=".json" hidden>
<script>
const $=id=>document.getElementById(id),fmt=n=>n.toLocaleString('en',{maximumFractionDigits:2}),time=n=>n?new Date(n).toLocaleString():'Unknown'
const stops=[
 ['London',51.5074,-.1278,'Your journey starts at Trafalgar Square.'],
 ['Kensington',51.505,-.188,'Kensington Gardens is home to the Albert Memorial.'],
 ['Kew',51.478,-.295,'The Palm House at Kew has a curved glass roof.'],
 ['Richmond',51.461,-.303,'Richmond Park is home to red and fallow deer.'],
 ['Staines',51.434,-.511,'The River Thames flows through Staines.'],
 ['Windsor',51.483,-.604,'Windsor Castle stands above the Thames. You made it!']]
const rad=Math.PI/180
stops.forEach((s,i)=>{let p=stops[i-1];s.k=i?p.k+12742*Math.asin(Math.sqrt(Math.sin((s[1]-p[1])*rad/2)**2+Math.cos(s[1]*rad)*Math.cos(p[1]*rad)*Math.sin((s[2]-p[2])*rad/2)**2)):0})
const goal=stops.at(-1).k
const dist=r=>r?r.steps/1000+(r.extra||0)/10:0
let zoom=0,km=0,people=[],who=0,seq=0,pace=null
let frame=0,shown=0,shownDay='',lastTiles=''
function move(){
 cancelAnimationFrame(frame)
 const day=$('date').value,start=shown,finish=Math.min(km,goal)
 const animate=shownDay===day && start!==finish && !zoom && !matchMedia('(prefers-reduced-motion: reduce)').matches
 shownDay=day
 if(!animate){shown=finish;draw();return}
 const began=performance.now()
 function tick(now){
  const t=Math.max(0,Math.min(1,(now-began)/1100))
  shown=start+(finish-start)*(1-(1-t)**3)
  draw()
  if(t<1)frame=requestAnimationFrame(tick)
 }
 frame=requestAnimationFrame(tick)
}
function draw(){
 const w=$('map').clientWidth,h=$('map').clientHeight
 if(!w)return
 const z=Math.min(14,Math.max(7,Math.floor(Math.log2((w-108)*360/(256*.477)))+zoom)),S=256*2**z
 const xy=s=>[S*(s[2]+180)/360,S*(1-Math.asinh(Math.tan(s[1]*rad))/Math.PI)/2]
 const pts=stops.map(xy)
 let j=stops.findIndex(s=>s.k>shown);if(j<0)j=stops.length-1
 let f=Math.min(1,(shown-stops[j-1].k)/(stops[j].k-stops[j-1].k))
 let pos=pts[j].map((n,i)=>pts[j-1][i]*(1-f)+n*f)
 let [x,y]=pos.map((n,i)=>Math.round((zoom>0?n:(pts[0][i]+pts.at(-1)[i])/2)-(i?h:w)/2))
 let tiles=''
 for(let a=Math.floor(x/256);a*256<x+w;a++)for(let b=Math.floor(y/256);b*256<y+h;b++)tiles+='<img alt="" style="left:'+(a*256-x)+'px;top:'+(b*256-y)+'px" src="https://tile.openstreetmap.org/'+z+'/'+a+'/'+b+'.png">'
 if(lastTiles!==tiles){$('tiles').innerHTML=tiles;lastTiles=tiles}
 const line=(arr,c,n,d='')=>'<polyline points="'+arr.join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+n+'" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="'+d+'"/>'
 let svg=line(pts,'white',10)+line(pts,'#184b49',5,'6 8')+line([...pts.slice(0,j),pos],'#e05c28',6)
 pts.forEach(([a,b],i)=>{svg+='<circle cx="'+a+'" cy="'+b+'" r="6" fill="'+(shown>=stops[i].k?'#fc9a46':'#164a48')+'" stroke="white" stroke-width="2"><title>'+stops[i][0]+'</title></circle>'
 if(i===0||i===pts.length-1||zoom>0)svg+='<text x="'+a+'" y="'+(b+(i===2?-55:29))+'" text-anchor="middle" font-weight="bold" fill="#143d3a" stroke="white" stroke-width="4" paint-order="stroke">'+stops[i][0]+'</text>'})
 $('route').innerHTML='<g transform="translate('+(-x)+' '+(-y)+')">'+svg+'<g transform="translate('+pos.join(' ')+')"><rect x="-34" y="-49" width="68" height="36" rx="18" fill="#fffaf0"/><text y="-23" font-size="22" text-anchor="middle">🦊 🐼</text></g></g>'
}
const key=i=>'fm1/'+$('date').value+'/'+i
const read=i=>JSON.parse(localStorage.getItem(key(i))||'null')
function valid(r){
 return r&&r.date===$('date').value&&Number.isInteger(r.steps)&&r.steps>=0&&r.steps<=500000&&
 [r.minutes,r.extra].every(n=>n==null||Number.isInteger(n)&&n>=0&&n<=1440)&&
 (r.calories==null||Number.isFinite(r.calories)&&r.calories>=0&&r.calories<=100000)
}
function show(){
 let first=read(0)
 people=[pace?{...pace,extra:first?.extra||0}:first,read(1)]
 km=people.reduce((a,r)=>a+dist(r),0)
 $('total').textContent=fmt(km)+' / '+fmt(goal)+' km'
 $('bar').max=goal;$('bar').value=Math.min(km,goal)
 $('percent').textContent=Math.min(100,Math.floor(km/goal*100))+'% complete'
 $('remain').textContent=fmt(Math.max(0,goal-km))+' km left'
 let next=stops.find(s=>s.k>km)
 $('next').textContent=next?'Next: '+next[0]+' · '+fmt(next.k-km)+' km':'Welcome to Windsor!'
 $('members').innerHTML=people.map((r,i)=>{
 let stat=(v,label)=>'<div><strong>'+(v==null?'—':fmt(v))+'</strong><small>'+label+'</small></div>'
 return '<article><div class=row><div><span class=avatar>'+(i?'🐼':'🦊')+'</span> &nbsp; '+(i?'Traveller 2':'You')+'</div><strong>'+fmt(dist(r))+' km</strong></div><div class="row stats">'+stat(r?.steps,'Steps')+stat(r?.minutes,'Active min')+stat(r?.calories,'Calories')+'</div><small>'+(r?(i===0&&pace?'PACE · Refreshed '+time(r.sync):r.source+' · Saved '+time(r.saved)):'Waiting for totals')+'<br>Extra minutes: '+(r?.extra||0)+'</small><div class=row style="margin-top:14px"><button data-edit="'+i+'">'+(i===0&&pace?'Add extra minutes':r?'Edit totals':'Add totals')+'</button>'+(i?'<button id=importer>Import day</button>':r?'<button id=exporter>Export steps</button>':'')+'</div></article>'
 }).join('')
 document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(+b.dataset.edit))
 $('importer').onclick=()=>$('file').click()
 if($('exporter'))$('exporter').onclick=()=>{
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'FamMiles1',date:$('date').value,steps:people[0].steps})],{type:'application/json'}));a.download='FamMiles-'+$('date').value+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 $('stamps').replaceChildren()
 stops.forEach(s=>{let b=document.createElement('button');b.disabled=s.k>km;b.textContent=(b.disabled?'○ ':'✓ ')+s[0];b.onclick=()=>$('fact').textContent=s[3];$('stamps').append(b)})
 $('fact').textContent=stops.filter(s=>s.k<=km).at(-1)[3];move()
}
function edit(i){
 seq++
 who=i;let r=people[i]
 $('title').textContent=i?'Traveller 2':'Your totals'
 $('day').textContent=$('date').value
 for(let k of ['steps','minutes','calories','extra']){$(k).value=r?.[k]??(k==='extra'?0:'');$(k).disabled=!i&&!!pace&&k!=='extra'}
 $('editor').showModal()
}
function save(i,r){
 if(!valid(r))throw Error('Check the date and totals.')
 localStorage.setItem(key(i),JSON.stringify({...r,saved:Date.now()}));show()
 $('msg').textContent='Saved for '+r.date+'. Repeat entries replace the earlier totals.'
}
$('form').onsubmit=e=>{
 e.preventDefault()
 let r={date:$('date').value,source:'Manual'}
 for(let k of ['steps','minutes','calories','extra'])r[k]=$(k).value===''?null:+$(k).value
 save(who,r);$('editor').close()
}
$('cancel').onclick=()=>$('editor').close()
$('file').onchange=async()=>{
 let f=$('file').files[0];$('file').value='';if(!f)return
 try{
 if(f.size>2048)throw Error()
 let r=JSON.parse(await f.text())
 if(!valid(r)||r.format!=='FamMiles1'||!confirm('Replace Traveller 2 totals with '+r.steps+' steps on '+r.date+'? Only import their own shared file.')){if(valid(r)&&r.format==='FamMiles1')return;throw Error()}
 save(1,{date:r.date,steps:r.steps,source:'File',extra:read(1)?.extra||0})
 }catch{$('msg').textContent='Select a FamMiles steps file for the displayed date.'}
}
let checked=0,calendarDay='',displayDay='',lastData=''
function statusLine(label,warn){
 $('state').textContent=label
 $('state').className=warn?'warn':''
 $('checked').textContent=checked?time(checked):'—'
 $('synced').textContent=pace?.sync?time(pace.sync):'—'
 $('offline').hidden=navigator.onLine
}
async function load(auto=false){
 if(auto && $('editor').open)return
 const now=today(),turn=++seq
 $('date').max=now
 if(!$('date').value||($('date').value===calendarDay && calendarDay!==now))$('date').value=now
 calendarDay=now
 const d=$('date').value
 if(d!==displayDay){displayDay=d;pace=null;checked=0;lastData='';show()}
 if(!auto)statusLine('Checking PACE…',false)
 try{
  const res=await fetch('/day/'+d,{method:'POST',headers:{'X-FamMiles':'1'},signal:AbortSignal.timeout(10000)})
  if(!res.ok)throw Error()
  const r=await res.json()
  if(turn!==seq||d!==$('date').value)return
  if(r!==null&&!valid(r))throw Error()
  checked=Date.now()
  pace=r
  const stale=pace&&d===now&&(!r.sync||checked-r.sync>3600000)
  statusLine(!pace?'No PACE steps':stale?'Refresh PACE':'PACE connected',!pace||stale)
  const signature=JSON.stringify([d,r,read(0),read(1)])
  if(signature!==lastData&&!$('editor').open){
   lastData=signature
   show()
  }
  if(!auto||pace||!read(0))$('msg').textContent=pace?'To get new watch data, use Refresh Data in PACE.':'No saved PACE steps for this day. You can enter both totals manually.'
 }catch{
  if(turn!==seq)return
  statusLine('Local check failed',true)
  $('msg').textContent='Showing the last available totals. FamMiles will retry in two minutes.'
 }
}
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
$('date').value=$('date').max=today()
$('date').onchange=$('refresh').onclick=()=>load()
setInterval(()=>load(true),120000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true)})
window.addEventListener('offline',()=>{$('offline').hidden=false})
window.addEventListener('online',()=>{lastTiles='';draw();load(true)})
$('fit').onclick=()=>{zoom=0;draw()}
$('plus').onclick=()=>{zoom=Math.min(4,zoom+1);draw()}
$('minus').onclick=()=>{zoom=Math.max(-1,zoom-1);draw()}
window.onresize=draw
load()
</script></html>
'@
if($Check){return}
$listener=[Net.HttpListener]::new()
$listener.Prefixes.Add($base)
$chrome='C:\Program Files\Google\Chrome\Application\chrome.exe'
$mutex=[Threading.Mutex]::new($false,'Local\FamMiles18474')
if(!$mutex.WaitOne(0)){Start-Process $chrome -ArgumentList "--app=$base";return}
try{
 $listener.Start()
 Start-Process $chrome -ArgumentList "--app=$base"
 while($listener.IsListening){
  $c=$listener.GetContext()
  $req=$c.Request
  $res=$c.Response
  $res.Headers['Cache-Control']='no-store'
  $res.Headers['Content-Security-Policy']="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://tile.openstreetmap.org; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
  $res.Headers['Referrer-Policy']='strict-origin-when-cross-origin'
  try{
   if($req.UserHostName -ne '127.0.0.1:18474'){throw 'Host'}
   if($req.Url.AbsolutePath -eq '/'){
    $res.ContentType='text/html; charset=utf-8'
    $body=$page
   }elseif($req.HttpMethod -eq 'POST' -and $req.Headers['Origin'] -eq $base.TrimEnd('/') -and $req.Headers['X-FamMiles'] -eq '1' -and $req.Url.AbsolutePath -match '^/day/(\d{4}-\d\d-\d\d)$'){
    $res.ContentType='application/json'
    $body=Read-PaceDay $Matches[1]
   }else{throw 'Route'}
  }catch{$res.StatusCode=400;$body='Unavailable'}
  try{$bytes=[Text.Encoding]::UTF8.GetBytes($body);$res.ContentLength64=$bytes.Length;$res.OutputStream.Write($bytes,0,$bytes.Length)}catch{}finally{$res.Close()}
 }
}finally{$listener.Close();$mutex.ReleaseMutex()}
