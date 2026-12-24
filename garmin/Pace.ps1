param([switch]$Check)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$base='http://127.0.0.1:18473/'
$homeDir=Join-Path $env:LOCALAPPDATA 'PaceLocal'
$secret=Join-Path $homeDir 'key.xml'
$data=Join-Path $homeDir 'history.json'
function Read-Archive($stream){
 $zip=[IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Read)
 try {
  foreach($entry in $zip.Entries){
   if($entry.Name -match '(UDSFile|sleepData|summarizedActivities|HRV|weight|biometric|metrics|bodyBattery|trainingHistory|wellness).*\.json$'){
    $reader=[IO.StreamReader]::new($entry.Open())
    try{$reader.ReadToEnd()}finally{$reader.Dispose()}
   }
  }
 }finally{$zip.Dispose()}
}
function Get-Updates($key,$from){
 $api='https://personal.connectapi.garmin.com'
 $token=Invoke-RestMethod "$api/personalapitoken-service/personal-api/personal-api-key/token" -Method Post -Headers @{Authorization="ApiKey $key"} -TimeoutSec 25 -MaximumRedirection 0
 if($token.access_token){$token=$token.access_token}
 $today=(Get-Date).Date
 $start=$today.AddDays(-6)
 if($from){$start=@($start,[datetime]::ParseExact($from,'yyyy-MM-dd',$null).AddDays(-1)) | Sort-Object | Select-Object -First 1}
 $rows=[Collections.Generic.List[object]]::new()
 $failed=@()
 while($start -le $today){
  $end=$start.AddDays(6)
  if($end -gt $today){$end=$today}
  $a=$start.ToString('yyyy-MM-dd')
  $b=$end.ToString('yyyy-MM-dd')
  $q="startDate=$a&endDate=$b"
  $paths=@{Daily="/usersummary-service/v2/dailysummaries?$q";Sleep="/sleep-service/sleep/dailySleepSummariesByDate?$q";HRV="/hrv-service/hrv/daily/$a/$b";Activities="/activitylist-service/activities/search/activities?start=0&limit=100&$q"}
  foreach($name in $paths.Keys){
   try{
    $v=Invoke-RestMethod ($api+$paths[$name]) -Headers @{Authorization="Bearer $token"} -TimeoutSec 25 -MaximumRedirection 0
    $rows.Add($v)
   }catch{
    if([int]$_.Exception.Response.StatusCode -eq 429){throw 'Rate limit'}
    $failed+="$name $a"
   }
  }
  $start=$end.AddDays(1)
 }
 @{rows=$rows;failed=$failed;date=$b}|ConvertTo-Json -Depth 28 -Compress
}
$page=@'
<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Pace / Overview</title>
<style>
*{box-sizing:border-box}body{background:#090e14;color:#f3f7fc;font:15px 'Segoe UI',sans-serif;margin:auto;max-width:1410px;padding:3vw}header,nav,footer,.flex{display:flex;align-items:center;gap:10px;flex-wrap:wrap}header{justify-content:space-between}b.logo{font:italic 900 26px Arial;letter-spacing:2px}em,a{color:#bafa53}small,p,summary{color:#9faec1}h1{font-size:clamp(30px,4vw,52px);letter-spacing:-2px;margin:35px 0 8px}button,input,label{font:inherit;cursor:pointer;color:inherit;background:#18212c;border:1px solid #283341;border-radius:9px;padding:10px 15px;color-scheme:dark}button:hover,label:hover{border-color:#bafa53}.on,#refresh{background:#bafa53;color:#101815;font-weight:650}nav{gap:5px;margin:25px 0}nav button{font-size:13px}section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,258px),1fr));gap:14px}article,aside,details{background:#111923;border:1px solid #23303e;border-radius:16px;padding:20px;min-width:0}aside{border-left:4px solid #bafa53;line-height:1.7}h2{font-size:20px;margin:32px 0 15px}strong{display:block;font-size:32px;margin:12px 0 4px;font-variant-numeric:tabular-nums}strong small{font-size:15px}canvas{width:100%;height:83px;display:block;margin-top:12px}summary{cursor:pointer}details,footer{margin:20px 0}#status{color:#c6d6e6}table{width:100%;text-align:left;border-collapse:collapse}td,th{padding:13px;border-bottom:1px solid #26303b}th{color:#99aaba}#tip{pointer-events:none;position:fixed;background:#ecf4ff;color:#101924;padding:8px;border-radius:6px}button:disabled{opacity:.5}
</style>
<header><b class=logo><em>///</em> PACE</b><div class=flex><label>Import ZIP<input hidden type=file id=file accept=".zip,.json"></label><button id=refresh>↻ Refresh Data</button></div></header>
<style>
#times{display:flex;gap:16px 42px;flex-wrap:wrap;margin-top:24px;padding:16px 0;border-block:1px solid #283341;font-variant-numeric:tabular-nums}
#times span{display:block;margin-top:4px;font-weight:600}
#age[data-state=Fresh]{color:#bafa53}#age[data-state=Delayed]{color:#ffbe61}#age[data-state=Outdated]{color:#ff816e}
</style>
<div id=times>
<div title="End of the latest daily summary from Garmin. This can differ from the watch sync time."><small>Garmin data through</small><span id=through>Awaiting refresh</span></div>
<div><small>Last successful refresh</small><span id=sync>—</span></div>
<div><small>Data age</small><span id=age>—</span></div>
<div><small>Local time zone</small><span id=zone></span></div>
</div>
<h1>Health & fitness</h1><div id=status role=status></div>
<details id=setup><summary>Connect Garmin</summary><p>Open <a href="https://connect.garmin.com/app/settings/personalApiToken" target=_blank rel=noopener>Garmin Personal API</a>. Create a personal key. Enter it here once. Windows protects the saved key for your account. Your history stays in %LOCALAPPDATA%\PaceLocal.</p><input id=key type=password autocomplete=off placeholder="Personal API key"> <button id=save>Save key</button></details>
<nav id=filters></nav><div id=custom hidden><input type=date id=begin> to <input type=date id=finish> <button id=apply>Apply</button></div>
<p id=range></p><aside id=insight></aside><main id=cards></main><h2>Activities</h2><article style="overflow:auto" id=list></article><footer><small>Daily averages unless marked total. Missing days are excluded. Charts show recorded values. Hover for dates.</small></footer><div id=tip hidden></div>
<script>
const $=id=>document.getElementById(id),day=86400000,iso=t=>new Date(t).toISOString().slice(0,10),today=()=>iso(Date.now()-new Date().getTimezoneOffset()*60000)
let db={days:{},acts:{}},period='Today',busy=false
const groups=[
['Daily movement','#bafa53',['Steps','','totalSteps steps'],['Distance','km','totalDistanceMeters totalDistanceInMeters',.001],['Calories','kcal','totalKilocalories totalCalories'],['Active minutes','min','intensityMinutes activeMinutes']],
['Heart & recovery','#ff816e',['Resting heart rate','bpm','restingHeartRate restingHeartRateInBeatsPerMinute'],['Peak heart rate','bpm','maxHeartRate maxHeartRateInBeatsPerMinute'],['Overnight HRV','ms','lastNightAvg lastNightAverage hrvLastNightAvg'],['Stress','/100','averageStressLevel avgStressLevel'],['Body Battery peak','/100','bodyBatteryHighestValue highestBodyBattery'],['Recovery time','h','recoveryTimeInMinutes',1/60]],
['Sleep','#ac98ff',['Sleep duration','h','sleepTimeSeconds sleepTimeInSeconds asleepSeconds',1/3600],['Sleep score','/100','sleepScore overallSleepScore'],['Deep sleep','h','deepSleepSeconds',1/3600],['REM sleep','h','remSleepSeconds',1/3600],['Light sleep','h','lightSleepSeconds',1/3600]],
['Performance','#54d8ff',['VO₂ max','ml/kg/min','vo2MaxValue vo2Max vo2MaxPrecise'],['Training load','', 'acuteTrainingLoad trainingLoad'],['Endurance score','','enduranceScore'],['Workout time · total','min','work',1,true]],
['Body metrics','#ffbe61',['Weight','kg','weightInGrams weight',.001],['BMI','','bmi bodyMassIndex'],['Body fat','%','bodyFat bodyFatPercentage']]]
const metrics=groups.flatMap(g=>g.slice(2))
function ingest(x,date){
 if(!x||typeof x!='object')return
 if(Array.isArray(x)){for(let i of x)ingest(i,date);return}
 let raw=x.calendarDate||x.sleepDate||x.summaryDate||x.date||x.startTimeLocal||x.measurementTimestampGMT||date
 let d=typeof raw=='number'&&raw>1e11&&raw<9e12?iso(raw):String(raw).slice(0,10)
 if(!/^\d{4}-\d\d-\d\d$/.test(d))d=date
 if(d&&x.activityId!=null&&x.duration!=null){
 let archive=typeof x.startTimeLocal=='number'||x.beginTimestamp!=null&&typeof x.activityType=='string'
 db.acts[x.activityId]={d,n:String(x.activityName||x.name||x.activityType?.typeKey||x.activityType||'Workout'),m:+x.duration/(archive?60000:60),km:(+x.distance||0)/(archive?100000:1000)}
 return}
 if(d){
 let obj={...x,...x.allDayStress,...x.bodyBattery,...x.hrvSummary}
 // Garmin Personal API v2 groups daily metrics by category.
 obj.totalSteps??=x.movement?.steps?.value
 obj.totalDistanceMeters??=x.movement?.steps?.distanceInMeters
 obj.totalKilocalories??=x.calories?.burnedTotal
 obj.restingHeartRate??=x.heartRate?.restingValue
 obj.maxHeartRate??=x.heartRate?.maxValue
 obj.averageStressLevel??=x.stress?.avgLevel
 obj.bodyBatteryHighestValue??=x.bodyBattery?.maxValue
 let minutes=x.intensityMinutes
 if(minutes && typeof minutes==='object' && (minutes.moderate!=null||minutes.vigorous!=null))
   obj.intensityMinutes=(minutes.moderate??0)+(minutes.vigorous??0)
 obj.sleepScore=x.sleepScores?.overall?.value??x.sleepScores?.overallScore??x.sleepScore
 obj.intensityMinutes??=x.moderateIntensityMinutes!=null?x.moderateIntensityMinutes+(x.vigorousIntensityMinutes||0):undefined
 obj.sleepTimeSeconds??=x.deepSleepSeconds!=null?x.deepSleepSeconds+(x.lightSleepSeconds||0)+(x.remSleepSeconds||0):undefined
 for(let [name,,keys,f=1] of metrics){
 let k=keys.split(' ').find(k=>typeof obj[k]=='number'&&obj[k]>=0)
 if(k)(db.days[d]??={})[name]=obj[k]*f
 }}
 for(let v of Object.values(x))if(v&&typeof v=='object')ingest(v,d)
}
const fmt=n=>n.toLocaleString('en',{maximumFractionDigits:2})
function graph(c,p,color){
 let g=c.getContext('2d'),w=c.width=640,h=c.height=166
 if(!p.length)return
 let v=p.map(i=>i[1]),lo=Math.min(...v),hi=Math.max(...v)
 let xy=p.map(([d,y],i)=>[8+i*624/Math.max(1,p.length-1),145-124*(y-lo)/(hi-lo||1)])
 g.strokeStyle=color;g.lineWidth=4;g.lineJoin='round';g.beginPath();xy.forEach(a=>g.lineTo(...a));g.stroke()
 let fill=g.createLinearGradient(0,0,0,h);fill.addColorStop(0,color+'64');fill.addColorStop(1,color+'00');g.lineTo(632,h);g.lineTo(8,h);g.fillStyle=fill;if(p.length>1)g.fill()
 g.fillStyle=color;g.beginPath();g.arc(...xy.at(-1),6,0,7);g.fill()
 c.onmousemove=e=>{let [d,n]=p[Math.round(e.offsetX/c.clientWidth*(p.length-1))],t=$('tip');t.hidden=false;t.style.left=Math.min(innerWidth-190,e.clientX)+'px';t.style.top=e.clientY-45+'px';t.textContent=d+' · '+fmt(n)}
 c.onmouseleave=()=>$('tip').hidden=true
}
function latestSummary(rows){
 let latest=null
 for(let row of rows){
  let entries=Array.isArray(row?.data)?row.data:[]
  for(let entry of entries){
   let stamp=entry?.wellnessChronology?.endTimestampGmt
   if(typeof stamp!=='string'||entry.includesWellnessData===false)continue
   let ms=Date.parse(/(Z|[+-]\d\d:\d\d)$/i.test(stamp)?stamp:stamp+'Z')
   if(Number.isFinite(ms)&&(latest===null||ms>latest))latest=ms
  }
 }
 return latest
}
function updateTimes(){
 const format=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
 $('zone').textContent=Intl.DateTimeFormat().resolvedOptions().timeZone
 $('sync').textContent=db.sync?format(db.sync):'No successful refresh'
 $('through').textContent=db.through?format(db.through):('through' in db?'Unavailable':'Click Refresh Data')
 let age=$('age'),diff=Date.now()-db.through
 age.dataset.state=''
 if(!db.through||diff<0){age.textContent=db.through?'Timestamp in future':'Unavailable';return}
 let min=Math.floor(diff/60000),state=diff<900000?'Fresh':diff<=3600000?'Delayed':'Outdated'
 let elapsed=min<1?'Under 1 min':min<60?min+' min':Math.floor(min/60)+' h '+min%60+' min'
 age.dataset.state=state
 age.textContent='● '+state+' · '+elapsed
}
setInterval(updateTimes,10000)
function render(){
 let days=structuredClone(db.days),acts=Object.values(db.acts).sort((a,b)=>b.d.localeCompare(a.d))
 for(let a of acts){let r=days[a.d]??={};r['Workout time · total']=(r['Workout time · total']||0)+a.m}
 let dates=Object.keys(days).sort(),end=today(),start=end,n=parseInt(period)
 if(period=='Custom'){start=$('begin').value;end=$('finish').value;if(!start||!end||start>end)return}
 else if(period=='All Time')start=dates[0]||end
 else if(n){let t=new Date(end);if(period.includes('Days'))start=iso(+t-(n-1)*day);else{let m=t.getUTCMonth()-(n==1?12:n),y=t.getUTCFullYear();start=iso(Date.UTC(y,m,Math.min(t.getUTCDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate())+1))}}
 let prev=iso(Date.parse(start)*2-Date.parse(end)-day)
 $('range').textContent=start+' — '+end+(period=='All Time'?'':'   /   Compared with '+prev+' — '+iso(Date.parse(start)-day))
 updateTimes()
 $('cards').replaceChildren();let insights=[]
 for(let [title,color,...items] of groups){
 let h=document.createElement('h2'),s=document.createElement('section');h.textContent=title;$('cards').append(h,s)
 for(let [name,unit,,,sum] of items){
 let series=dates.filter(d=>days[d][name]!=null).map(d=>[d,days[d][name]])
 let p=series.filter(([d])=>d>=start&&d<=end),q=series.filter(([d])=>d>=prev&&d<start)
 let stat=a=>a.reduce((v,x)=>v+x[1],0)/(sum?1:a.length)
 let delta='No comparison'
 if(p.length&&q.length){let diff=stat(p)-stat(q);delta=(diff>0?'+':'')+fmt(diff)+' '+unit
 if(Math.abs(diff)>.01)insights.push(name+' '+delta)}
 let box=document.createElement('article')
 box.innerHTML=name+'<strong>'+(p.length?fmt(stat(p)):'—')+' <small>'+unit+'</small></strong><small>'+ (p.length?delta+' · '+p.length+' days':'No records')+'</small><canvas></canvas>'
 s.append(box);graph(box.lastChild,p,color)
 }}
 $('insight').textContent=insights.length?'Change from prior period   /   '+insights.slice(0,4).join('   •   '):dates.length?'Select a period with earlier records to see changes.':'Connect Garmin and click Refresh Data for the last seven days. Import your Garmin export for earlier history.'
 let table=document.createElement('table');table.innerHTML='<tr><th>Date</th><th>Workout</th><th>Minutes</th><th>km</th></tr>'
 for(let a of acts.filter(a=>a.d>=start&&a.d<=end)){let r=table.insertRow();for(let v of [a.d,a.n,fmt(a.m),fmt(a.km)])r.insertCell().textContent=v}
 $('list').replaceChildren(table.rows.length>1?table:'No workouts in this period.')
}
for(let p of ['Today','7 Days','30 Days','3 Months','6 Months','1 Year','All Time','Custom']){
 let b=document.createElement('button');b.textContent=p;b.className=p==period?'on':''
 b.onclick=()=>{period=p;for(let a of $('filters').children)a.className=a===b?'on':'';$('custom').hidden=p!='Custom';render()};$('filters').append(b)}
$('begin').value=iso(Date.now()-29*day);$('finish').value=today();$('apply').onclick=render
async function post(path,body=''){
 let r=await fetch('/'+path,{method:'POST',headers:{'X-Pace':'local'},body})
 if(!r.ok)throw Error(await r.text());return r.json()
}
async function run(fn){
 if(busy)return;busy=true;$('refresh').disabled=true;$('status').textContent='Working…'
 let before=structuredClone(db)
 try{$('status').textContent=await fn()}catch(e){db=before;$('status').textContent=e.message}
 finally{busy=false;$('refresh').disabled=false;render()}
}
$('save').onclick=()=>run(async()=>{await post('key',$('key').value.trim());$('key').value='';$('setup').open=false;return 'Key saved. Click Refresh Data.'})
$('refresh').onclick=()=>run(async()=>{
 let r=await post('refresh',db.last||'');ingest(r.rows)
 if(!r.failed.some(f=>f.startsWith('Daily ')))db.through=latestSummary(r.rows)
 if(!r.failed.length){db.last=r.date;db.sync=Date.now()}
 await post('store',JSON.stringify(db))
 return r.failed.length?'Incomplete refresh. Check these sources: '+r.failed.join(', '):'Refresh complete. '+Object.keys(db.days).length+' days stored.'
})
$('file').onchange=()=>run(async()=>{
 let f=$('file').files[0];$('file').value=''
 let r=f.name.endsWith('.json')?JSON.parse(await f.text()):await post('zip',f)
 ingest(r);await post('store',JSON.stringify(db));return 'History now contains '+Object.keys(db.days).length+' days and '+Object.keys(db.acts).length+' workouts.'
})
run(async()=>{let r=await post('load');if(r.history)db=r.history;$('setup').open=!r.key;return r.key?'Local history · Manual refresh':'Connect Garmin or import a file.'})
</script>
'@
if($Check){return}
New-Item -ItemType Directory -Path $homeDir -Force|Out-Null
$server=[Net.HttpListener]::new()
$server.Prefixes.Add($base)
$mutex=[Threading.Mutex]::new($false,'Local\Pace18473')
if(!$mutex.WaitOne(0)){
 Start-Process 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList "--app=$base"
 return
}
$server.Start()
try{
 Start-Process 'C:\Program Files\Google\Chrome\Application\chrome.exe' -ArgumentList "--app=$base"
 while($server.IsListening){
 $pending=$server.GetContextAsync()
 $pending.Wait()
 $ctx=$pending.Result
 $req=$ctx.Request
 $res=$ctx.Response
 $res.ContentType='application/json; charset=utf-8'
 $res.Headers['Cache-Control']='no-store'
 $res.Headers['Content-Security-Policy']="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'"
 $msg='Request failed. Check the file and local storage.'
 try{
 if($req.UserHostName -ne '127.0.0.1:18473'){throw}
 $path=$req.Url.AbsolutePath
 if($path -eq '/'){
 $res.ContentType='text/html; charset=utf-8'
 $out=$page
 }else{
 if($req.HttpMethod -ne 'POST' -or $req.Headers['X-Pace'] -ne 'local' -or $req.Headers['Origin'] -ne $base.TrimEnd('/')){throw}
 if($path -ne '/zip'){$body=[IO.StreamReader]::new($req.InputStream).ReadToEnd()}
 $out=switch($path){
 '/load' {
 $hist=if(Test-Path $data){[IO.File]::ReadAllText($data)}else{'null'}
 '{"key":'+(Test-Path $secret).ToString().ToLower()+',"history":'+$hist+'}'
 }
 '/key' {
 if(!$body){throw}
 ConvertTo-SecureString $body -AsPlainText -Force | Export-Clixml $secret
 $body=$null
 'true'
 }
 '/store' {
 if(!$body.StartsWith('{"days":')){throw}
 [IO.File]::WriteAllText("$data.tmp",$body)
 if(Test-Path $data){[IO.File]::Replace("$data.tmp",$data,"$data.bak")}else{[IO.File]::Move("$data.tmp",$data)}
 'true'
 }
 '/zip' {
 $items=@(Read-Archive $req.InputStream)
 if(!$items.Count){$msg='No supported Garmin JSON files in this ZIP.';throw}
 '['+($items -join ',')+']'
 }
 '/refresh' {
 $msg='Save a Garmin Personal API key first.'
 $cred=[pscredential]::new('local',(Import-Clixml $secret))
 $msg='Garmin did not respond. Check your key and network. If rate limited, try later.'
 Get-Updates $cred.GetNetworkCredential().Password $body
 }
 default {throw}
 }
 }
 }catch{$res.StatusCode=400;$out=$msg}
 try{$bytes=[Text.Encoding]::UTF8.GetBytes($out);$res.ContentLength64=$bytes.Length;$res.OutputStream.Write($bytes,0,$bytes.Length)}catch{}finally{$res.Close()}
 }
}finally{$server.Close();$mutex.ReleaseMutex()}
