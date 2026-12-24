'use strict'
const $=s=>document.querySelector(s), dialog=$('dialog'), base='https://nyc.cloud.appwrite.io/v1',project='6b29efd00017f6bf6cb6'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const assetRoot=new URL('.',document.currentScript.src).href
const photoUrl=v=>v.startsWith('https://')?v:assetRoot+v+'.webp'
const image=v=>esc(photoUrl(v||'harbour'))
const btn=(doIt,label,id='',style='')=>'<button type="button" class="'+style+'" data-do="'+doIt+'" data-id="'+esc(id)+'">'+esc(label)+'</button>'
const fields=(key,label,v='',type='text',max=100,optional=false)=>'<label>'+label+(type==='area'?'<textarea name="'+key+'" maxlength="'+max+'" '+(optional?'':'required')+'>'+esc(v)+'</textarea>':'<input type="'+type+'" name="'+key+'" value="'+esc(v)+'" maxlength="'+max+'" '+(type==='number'?'min="1" max="'+max+'" ':'')+(optional?'':'required')+'>')+'</label>'
const defaults={headline:'Grenada,',accent:'your way.',intro:$('#intro').textContent,about:$('#story').textContent,image:'harbour',contact:'',whatsapp:''}
let data={tours:[],requests:[],page:{}},selected='',month='',emailTokenId='',jwt='',expires=0,slide=0,session=false,driver=false,timer,seq=0
async function rest(path,body,method='POST'){
 const h={'X-Appwrite-Project':project,'Content-Type':'application/json'}
 if(sessionStorage.fallback)h['X-Fallback-Cookies']=sessionStorage.fallback
 const r=await fetch(base+path,{method,headers:h,credentials:'include',body:body&&JSON.stringify(body)})
 const cookies=r.headers.get('x-fallback-cookies')
 if(cookies)sessionStorage.fallback=cookies
 const result=r.status===204?{}:await r.json()
 if(!r.ok)throw Object.assign(Error(result.message||'Please try again.'),{status:r.status})
 return result
}
async function createTokenSession(tokenId,secret){
 if(!tokenId||!secret)throw Error('Sign-in token is missing or expired. Please request a new login code or try Google again.')
 return rest('/account/sessions/token',{tokenId,secret})
}
async function api(action,values={}){
 if(session&&Date.now()>expires){jwt=(await rest('/account/jwts',{})).jwt;expires=Date.now()+600000}
 const r=await rest('/functions/booking/executions',{body:JSON.stringify({...values,month,action,jwt:session?jwt:''}),async:false,method:'POST',headers:{'content-type':'application/json'}})
 if(!r.responseBody)throw Error('Service unavailable. Try again shortly.')
 const result=JSON.parse(r.responseBody)
 if(result.error)throw Object.assign(Error(result.error),{status:r.responseStatusCode})
 return result
}
function message(m){clearTimeout(timer);$('#message').textContent=m;$('#message').hidden=false;timer=setTimeout(()=>$('#message').hidden=true,5500)}
function popup(html){$('#body').innerHTML=html+'<p role="alert" id="err"></p>';dialog.showModal();dialog.scrollTop=0}
function form(title,action,html,label){popup('<h3>'+esc(title)+'</h3><form data-action="'+action+'">'+html+'<button>'+label+'</button></form>')}
const places=[
 ['Carenage',12.05175,-61.75099,'harbour','Walk along the waterfront in St. George’s.'],
 ['Fort Frederick',12.04808,-61.7374,'harbour','Look out over the harbour and hills.'],
 ['Grand Anse',12.026,-61.760,'beach','Spend time on the sand or stop for a swim.'],
 ['Morne Rouge',12.01762,-61.77157,'beach','Explore a sheltered bay south of Grand Anse.'],
 ['Annandale Falls',12.08744,-61.71706,'forest','Stop for a walk to the waterfall.'],
 ['Grand Etang',12.09694,-61.69611,'forest','Explore the forest around the crater lake.'],
 ['Belmont Estate',12.17457,-61.62693,'forest','Ask about cocoa, chocolate and estate tours.'],
 ['Levera Beach',12.22618,-61.60872,'beach','Take in the northern coastline.'],
 ['Airport',12.00417,-61.78611,'van','Maurice Bishop International Airport.']
]
const categories=['Nature','Beach','Heritage','Custom','Transfers','Cruise','Food','Events']
const money=n=>'EC$'+(Number(n||0)/100).toFixed(2)
const clock=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
const stamp=s=>s.date+' · '+(s.start==null?'Full day':clock(s.start)+' – '+clock(s.end))
const options=(a,v)=>a.map(k=>'<option value="'+esc(k)+'" '+(k===v?'selected':'')+'>'+esc(k)+'</option>').join('')
const hidden=(k,v)=>'<input type="hidden" name="'+k+'" value="'+esc(v)+'">'
const isActive=s=>!['Cancelled','Declined'].includes(s.status)
let route=[],place=4,filter='All',map,layer,authPurpose='trips',gallery=[],pic=0
$('#place').innerHTML=options(places.map(p=>p[0]),places[place][0])
$('#place').onchange=e=>choose(e.target.selectedIndex)
function choose(i){place=i;$('#place').selectedIndex=i;if(map)map.panTo(places[i].slice(1,3));draw()}
function initMap(){
 if(map||!window.L)return
 $('#map').innerHTML=''
 map=L.map('map',{scrollWheelZoom:false,minZoom:10,maxZoom:17}).fitBounds(places.map(p=>p.slice(1,3)),{padding:[26,38]})
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',maxZoom:19}).addTo(map)
 layer=L.layerGroup().addTo(map)
 const reset=L.control({position:'topright'})
 reset.onAdd=()=>{const b=document.createElement('button');b.textContent='Reset';b.onclick=()=>map.fitBounds(places.map(p=>p.slice(1,3)),{padding:[26,38]});return b}
 reset.addTo(map)
 draw()
}
function draw(){
 const [name,lat,lng,img,desc]=places[place],add=!route.includes(place)
 $('#spot').innerHTML='<p>'+esc(desc)+'</p>'+btn(add?'addStop':'removeStop',add?'Add stop':'Remove stop',place,'line')+' <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query='+lat+','+lng+'">Google Maps</a>'
 $('#route').innerHTML=route.length?route.map((i,j)=>'<div class="row"><button data-do="locate" data-id="'+i+'">'+(j+1)+'. '+places[i][0]+'</button><div>'+(j?'<button aria-label="Move up" data-do="up" data-id="'+j+'">↑</button>':'')+'<button aria-label="Remove stop" data-do="removeStop" data-id="'+i+'">×</button></div></div>').join('')+'<p>Lines show stop order only. Confirm travel time and fees with your driver.</p>':'<p>Select a pin or choose a stop to start planning.</p>'
 const point=i=>places[i].slice(1,3)
 const mark=i=>'<span class="pin '+(i===place?'current ':'')+(route.includes(i)?'chosen':'')+'">'+(route.includes(i)?route.indexOf(i)+1:'•')+'</span>'
 if(map){
 layer.clearLayers()
 if(route.length>1)L.polyline(route.map(point),{weight:4,dashArray:'6 7',color:'#064d36'}).addTo(layer)
 places.forEach((p,i)=>L.marker(point(i),{title:p[0],alt:p[0],zIndexOffset:i===place?1500:0,icon:L.divIcon({html:mark(i),className:'marker',iconSize:[30,30]})}).addTo(layer).bindTooltip(p[0],{permanent:i===place,direction:'top',offset:[0,-14]}).on('click',()=>choose(i)))
 }else{
 const positions=[[22,73],[37,75],[18,81],[10,87],[33,57],[49,52],[74,26],[82,9],[6,95]]
 $('#map').innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%"><path fill="#b9d5ae" d="M4 95L16 85 21 76 20 59 26 40 40 27 65 14 83 5 86 20 94 35 82 47 85 55 76 72 62 79 53 95 32 89Z"/><polyline fill="none" stroke="#225c47" stroke-dasharray="2 1" points="'+route.map(i=>positions[i].join(',')).join(' ')+'"/></svg>'+places.map((p,i)=>'<button data-do="locate" aria-label="'+p[0]+'" title="'+p[0]+'" data-id="'+i+'" style="left:'+positions[i][0]+'%;top:'+positions[i][1]+'%">'+mark(i)+'</button>').join('')+'<b>Grenada · '+places[place][0]+' · Sketch map</b>'
 }
 translate()
}
function calendar(target,status,manage){
 const first=new Date(month+'-01T12:00:00Z'),count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
 let html='<div class="row"><button aria-label="Previous month" data-do="earlier" '+(month<=data.today.slice(0,7)?'disabled':'')+'>‹</button><strong>'+first.toLocaleString(lang,{month:'long',year:'numeric',timeZone:'UTC'})+'</strong><button aria-label="Next month" data-do="later" '+(month>=data.last.slice(0,7)?'disabled':'')+'>›</button></div><div class="week">'+['Su','Mo','Tu','We','Th','Fr','Sa'].map((d,i)=>'<b>'+new Date(2024,8,1+i).toLocaleString(lang,{weekday:'short'}).slice(0,2)+'</b>').join('')+'<span></span>'.repeat(first.getUTCDay())
 const t=data.tours.find(t=>t.id===selected)
 for(let i=1;i<=count;i++){
 const date=month+'-'+String(i).padStart(2,'0'),s=date<data.today||date>data.last?'past':status[date]||'Free'
 const open=t?.times?.[date]?.length
 html+='<button title="'+date+' · '+s+'" aria-label="'+date+' '+s+'" class="'+s.replace(' ','-')+'" data-do="'+(manage?'manage':'book')+'" data-id="'+date+'" '+(s==='past'||(!manage&&!open)?'disabled':'')+'>'+i+(!manage&&open&&s!=='Free'?' +':'')+'</button>'
 }
 $(target).innerHTML=html+'</div><p class="hint">'+(manage?'':'A + means there are still times available.')+'</p>'
}
function dates(){
 const t=data.tours.find(t=>t.id===selected)
 $('#days').hidden=!t;
 $('#details').textContent=t?[t.title,t.amount?money(t.amount):tr('Price on request'),t.minutes/60+' h',t.capacity+' '+tr('guests')].join(' · '):tr('No tours currently available.')
 const p=t?.profile
 $('#host').innerHTML=p?.name?'<div class="host"><img src="'+image(p.photo)+'" alt=""><div><strong>'+esc(p.name)+'</strong><br>'+esc(p.vehicle)+' · '+p.seats+' seats<br>'+esc(p.bio)+'</div></div>':''
 if(t)calendar('#days',t.calendar,false)
 if(driver)calendar('#driverDays',Object.fromEntries(data.requests.filter(isActive).map(s=>[s.date,s.status])),true)
 translate()
}
function card(t,mine){return '<article><button class="preview" data-do="gallery" data-id="'+t.id+'"><img loading="lazy" src="'+image(t.image)+'" alt="'+esc(t.title)+'"><span>'+tr('Gallery')+'</span></button><h3>'+esc(t.title)+'</h3><b>'+[mine&&!t.active?'Hidden':'',t.minutes/60+' h',t.amount?money(t.amount):tr('Price on request')].filter(Boolean).join(' · ')+'</b><p>'+esc(t.description)+'</p>'+btn(mine?'edit':'plan',mine?'Edit tour':'Check availability',t.id)+'</article>'}
function cards(){
 const tours=data.tours.filter(t=>t.active),cats=['All',...new Set(tours.map(t=>t.category))]
 if(!cats.includes(filter))filter='All'
 $('#filters').innerHTML=cats.map(k=>btn('filter',k,k,k===filter?'':'line')).join('')
 $('#cards').innerHTML=tours.filter(t=>filter==='All'||t.category===filter).map(t=>card(t,false)).join('')||'No tours currently available.'
 translate()
}
function trip(s,mine){
 const active=isActive(s),can=active&&s.status==='Pending',ref=esc(s.ref)
 return '<article class="trip" id="trip-'+s.id+'"><b>'+stamp(s)+' · '+tr(s.status)+'</b><h3>'+esc(s.title)+'</h3>'+ref+' · '+s.guests+' '+tr('guests')+'<p>'+esc(s.name)+' · '+esc(s.pickup)+'<br>'+esc((s.stops||[]).join(' → '))+'<br>'+esc(s.notes)+'</p>'+(mine?'<p><a href="mailto:'+encodeURIComponent(s.email)+'">'+esc(s.email)+'</a> '+esc(s.phone)+'</p>':'')+(s.amount?'<p>'+tr('Total')+' '+money(s.amount)+' · '+tr('Paid')+' '+money(s.paid)+'</p>':'')+'<div class="actions">'+(!mine&&s.reviewState==='available'?btn('review',tr('Write a review'),s.id):!mine&&s.reviewState==='published'?'<b>'+tr('Review published')+'</b>':'')+(mine&&can?btn('quote','Set quote',s.id,'line')+btn('accept','Accept',s.id):'')+(mine&&s.status==='Booked'?btn('start','Start trip',s.id):'')+(mine&&s.status==='In progress'?btn('finish','Complete trip',s.id):'')+(can||mine&&s.status==='Booked'&&!s.paid?btn(mine?'release':'cancel',mine&&can?'Decline':'Cancel',s.id,'line'):'')+(active&&s.amount?btn('document',can?'Quote':'Invoice',s.id,'line')+(s.paid?btn('receipt','Receipt',s.id,'line'):'')+(mine&&!can&&(s.paid||0)<s.amount?btn('record','Record payment',s.id):''):'')+'</div></article>'
}
function dashboard(){
 $('#welcome').textContent=data.driver
 $('#myTours').innerHTML=data.tours.filter(t=>t.mine).map(t=>card(t,true)).join('')||'Add a tour to start receiving requests.'
 const list=data.requests.filter(s=>!s.block).sort((a,b)=>a.date.localeCompare(b.date)||a.start-b.start)
 const k=$('#bucket').value
 const groups=[['Today',data.today],['This month',data.today.slice(0,7)]]
 const revenue=groups.map(([name,prefix])=>{const trips=list.filter(s=>s.date.startsWith(prefix)&&isActive(s));return '<p><b>'+name+'</b> · '+trips.length+' trips · '+trips.filter(s=>s.status==='Completed').length+' completed · '+money(trips.reduce((n,s)=>n+(s.paid||0),0))+' received for those trips</p>'}).join('')
 $('#performance').innerHTML=revenue
 $('#inbox').innerHTML=list.filter(s=>k==='All'||(k==='Upcoming'?isActive(s)&&s.status!=='Completed':k==='Cancelled'?!isActive(s):k===s.status)).map(s=>trip(s,true)).join('')||'<p>No matching trips.</p>'
 $('#metrics').innerHTML=[['Pending',list.filter(s=>s.status==='Pending').length],['Confirmed',list.filter(s=>s.status==='Booked').length],['Completed',list.filter(s=>s.status==='Completed').length],['Collected · all time',money(list.reduce((n,s)=>n+(s.paid||0),0))]].map(([l,n])=>'<div>'+l+'<strong>'+n+'</strong></div>').join('')
}
$('#bucket').onchange=dashboard
let prefs={},prefsLoaded=false
async function loadPrefs(){
 try{prefs=await rest('/account/prefs',undefined,'GET');prefsLoaded=true}
 catch{prefs={};prefsLoaded=false}
}
function accountInfo(){
 const {account,profile,driver}=data
 const name=prefs.islandName||account.name||profile?.name||account.email?.split('@')[0]||tr(driver?'Driver':'Customer')
 const saved=prefs.islandPhoto
 const photo=saved==='none'?'':/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(saved)?saved:
  profile?.photo?.startsWith('https://')?profile.photo:''
 const role=tr(driver?'Driver':'Customer')
 const avatar='<span class="portrait" aria-hidden="true"><svg viewBox="0 0 40 40" fill="currentColor"><circle cx="20" cy="14" r="7"/><path d="M6 36a14 13 0 0 1 28 0Z"/></svg>'+(photo?'<img referrerpolicy="no-referrer" alt="" src="'+esc(photo)+'">':'')+'</span>'
 return {name,photo,role,avatar}
}
document.addEventListener('error',e=>{if(e.target.matches?.('.portrait img'))e.target.remove()},true)
function showIdentity(){
 const button=$('#trips')
 button.classList.toggle('signed',!!data.account)
 if(!data.account){button.textContent=tr('Sign in');button.removeAttribute('aria-label');return}
 const {name,role,avatar}=accountInfo()
 button.setAttribute('aria-label',name+' · '+role+' · '+tr('My trips'))
 button.innerHTML=avatar+'<span class="identity"><b>'+esc(name)+'</b><span>'+esc(role)+'</span></span><span aria-hidden="true">⌄</span>'
}
function accountCard(){
 const {name,role,avatar,photo}=accountInfo()
 return '<div class="accountCard"><button type="button" data-do="photo" aria-label="'+tr('Change photo')+'">'+avatar+'</button><h3>'+esc(name)+'</h3><b>'+esc(role)+'</b><div>'+esc(data.account.email)+'</div><input id="photoFile" hidden type="file" accept="image/jpeg,image/png,image/webp"><div class="actions">'+btn('photo','Change photo','','line')+(photo?btn('clearPhoto','Remove photo','','line'):'')+btn('rename','Edit name','','line')+'</div><div class="actions">'+(data.driver?btn('driver','Driver portal'):'')+btn('logout','Sign out','','line')+'</div></div>'
}
async function savePrefs(change){
 const current=await rest('/account/prefs',undefined,'GET')
 const next={...current,...change}
 await rest('/account/prefs',{prefs:next},'PATCH')
 prefs=next;prefsLoaded=true
 showIdentity()
 if(dialog.open)trips()
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='photoFile')return
 const file=e.target.files[0]
 e.target.value=''
 if(!file)return
 try{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>5242880)throw Error('Choose a JPG, PNG or WebP up to 5 MB.')
  const img=await createImageBitmap(file)
  const side=Math.min(img.width,img.height),canvas=document.createElement('canvas')
  canvas.width=canvas.height=160
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#f4f6ec';ctx.fillRect(0,0,160,160)
  ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,160,160)
  img.close()
  await savePrefs({islandPhoto:canvas.toDataURL('image/jpeg',0.79)})
 }catch(err){message(err.message);if($('#err'))$('#err').textContent=err.message}
})

function renderReviews(){
 const feedback=data.feedback
 $('#reviewLink').textContent=tr(data.account?'Review a trip':'Sign in to review')
 $('#ratingSummary').textContent=feedback?.count
  ? feedback.average.toFixed(1)+' / 5 · '+feedback.count+' '+tr(feedback.count===1?'review':'reviews')
  : tr('Sign in before booking to review your trip once it’s complete.')
 $('#feedback').innerHTML=(feedback?.recent||[]).map(r=>
  '<article class="guestReview"><strong aria-label="'+r.rating+' / 5">'+'★'.repeat(r.rating)+'☆'.repeat(5-r.rating)+'</strong><p>'+esc(r.comment)+'</p><b>'+esc(tr(r.title))+'</b></article>'
 ).join('')
}
function render(){
 if(!data.driver)driver=false
 $('#portal').hidden=!data.driver
 showIdentity()
 renderReviews()
 const p={...defaults,...data.page}
 for(const k of ['intro','headline','accent'])$('#'+k).textContent=p[k]
 $('#story').textContent=p.about
 $('#hero').src=photoUrl(slide?['','beach','forest'][slide]:p.image)
 const phone=p.whatsapp.replace(/\D/g,'')
 $('#contact').innerHTML=esc(p.contact)+(phone?' · <a target="_blank" rel="noopener" href="https://wa.me/'+phone+'">WhatsApp</a>':'')
 const tours=data.tours.filter(t=>t.active)
 cards()
 if(!tours.some(t=>t.id===selected))selected=tours[0]?.id||''
 $('#tour').innerHTML=tours.map(t=>'<option value="'+esc(t.id)+'">'+esc(tr(t.title))+'</option>').join('')
 $('#tour').value=selected
 $('#panel').hidden=!driver;$('#home').hidden=driver
 if(driver)dashboard()
 else if(map)requestAnimationFrame(()=>map.invalidateSize())
 dates()
}
async function refresh(force=false){
 const version=++seq,r=await api('view')
 if(r.account&&!prefsLoaded)await loadPrefs()
 if(version!==seq)return
 month=r.month
 if(force||JSON.stringify(data)!==JSON.stringify(r)){data=r;render()}
}
function booking(date){
 const t=data.tours.find(t=>t.id===selected),me=data.account?{...data.account,name:prefs.islandName||data.account.name}:{}
 const stops=t.category==='Custom'?route.map(i=>places[i][0]):[]
 form('Request a tour','request','<strong>'+esc(tr(t.title))+' · '+date+'</strong><p>'+esc(stops.join(' → '))+'</p>'+hidden('stops',JSON.stringify(stops))+hidden('date',date)+hidden('id',t.id)+'<div class="pair"><label>Start time<select name="time" required>'+options(t.times[date])+'</select></label>'+fields('guests',tr('Guests')+' (1–'+t.capacity+')',1,'number',t.capacity)+'</div>'+fields('pickup','Pickup location','','text',180)+fields('name','Full name',me.name)+fields('email','Email',me.email,'email',200)+fields('phone','Phone (optional)','','tel',40,true)+fields('notes','Notes (optional)','','area',800,true)+'<p>Pending driver approval. No online payment.</p>'+(!me.email?'<p>Sign in before booking to save this trip to your account.</p>':''),'Send request')
}
function galleryShow(){
 popup('<img class="large" alt="" src="'+image(gallery[pic])+'"><p>Island Soul · '+(pic+1)+' / '+gallery.length+'</p><div class="row">'+btn('prevpic','Previous')+btn('nextpic','Next')+'</div>')
}
function login(purpose){
 authPurpose=purpose
 form(purpose==='driver'?'Approved drivers only':'Sign in','login',(purpose==='driver'?'<p>Only accounts selected by the owner can access the driver portal.</p>':'<p>Sign in before booking to review your trip once it’s complete.</p>')+btn('google','Continue with Google','','line')+'<p>Or request an email code.</p>'+fields('email','Email','','email',200),'Send login code')
}
function trips(){
 popup(accountCard()+'<h3>My trips</h3>'+(data.history.map(s=>trip(s,false)).join('')||'<p>No trips yet.</p><p>Sign in before booking to review your trip once it’s complete.</p>'))
}
function openAccount(){
 if(authPurpose==='driver'&&data.driver){dialog.close();driver=true;render();scrollTo(0,0)}
 else{trips();if(authPurpose==='driver')$('#err').textContent='This account needs driver approval.'}
}

function picture(v){return '<label>Photo<select name="photo">'+['harbour','forest','beach','van','custom'].map(k=>'<option '+(v===k||k==='custom'&&v.startsWith('https://')?'selected':'')+'>'+k+'</option>').join('')+'</select></label>'+fields('url','Custom photo URL (HTTPS)',v.startsWith('https://')?v:'','url',500,true)}
$('#tour').onchange=e=>{selected=e.target.value;dates()}
document.querySelectorAll('.legend').forEach(x=>x.innerHTML=['Free','Pending','Booked','Unavailable'].map(k=>'<span class="'+k+'">'+k+'</span>').join(''))
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const {do:a,id}=b.dataset
 try{
 if(a==='photo')return $('#photoFile').click()
 if(a==='clearPhoto')return await savePrefs({islandPhoto:'none'})
 if(a==='rename')return form('Edit name','rename',fields('name',tr('Display name'),accountInfo().name,'text',60),'Save')
 if(a==='google')return googleLogin()
 if(a==='close')return dialog.close()
 if(a==='print')return window.print()
 if(a==='filter'){filter=id;cards();return}
 if(a==='gallery'){
 const t=data.tours.find(t=>t.id===id)
 gallery=[...new Set([t.image,'harbour','beach','forest','van'])];pic=0;galleryShow();return
 }
 if(['prevpic','nextpic'].includes(a)){pic=(pic+gallery.length+(a==='nextpic'?1:-1))%gallery.length;return galleryShow()}
 if(a==='next'||a==='prev'){slide=(slide+(a==='next'?1:2))%3;render();return}
 if(a==='locate')return choose(+id)
 if(a==='addStop'){if(!route.includes(+id))route.push(+id);return draw()}
 if(a==='removeStop'){route=route.filter(i=>i!==+id);return draw()}
 if(a==='up'){route.splice(+id-1,0,...route.splice(+id,1));return draw()}
 if(a==='earlier'||a==='later'){
 const prev=month,d=new Date(month+'-01T12:00Z')
 d.setUTCMonth(d.getUTCMonth()+(a==='later'?1:-1));month=d.toISOString().slice(0,7)
 try{await refresh(true)}catch(err){month=prev;throw err}return
 }
 if(a==='plan'||a==='home'||a==='route'){
 if(a==='route'){
 const tour=data.tours.find(t=>t.category==='Custom'&&t.active)
 if(!tour)return message('No custom tours currently available.')
 selected=tour.id
 }
 driver=false;if(id)selected=id;render();location.hash=a==='home'?'home':'calendar';$(location.hash).scrollIntoView();return
 }
 if(a==='review'){
  const trip=data.history.find(s=>s.id===id&&s.reviewState==='available')
  if(!trip)return trips()
  return form('Write a review','review',hidden('id',trip.id)+'<b>'+esc(tr(trip.title))+'</b><label>'+tr('Rating')+'<select name="rating" required><option value="">'+tr('Choose a rating')+'</option>'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' / 5  '+'★'.repeat(n)+'</option>').join('')+'</select></label>'+fields('comment',tr('Your experience'),'','area',600)+'<p>Your rating, comment and tour will be public. Leave out names and contact details.</p>','Publish review')
 }
 if(a==='book')return booking(id)
 if(a==='driver'||a==='trips'){
 authPurpose=a
 if(session&&data.account)return openAccount()
 return login(a)
 }
 if(a==='logout'){try{await rest('/account/sessions/current',undefined,'DELETE')}finally{sessionStorage.clear();location.replace('./')};return}
 if(a==='profile'){
 const p=data.profile||{}
 return form('Profile & vehicle','profile',fields('name','Public name',p.name||data.driver,'text',60)+fields('bio','About you',p.bio,'area',400,true)+fields('vehicle','Vehicle',p.vehicle,'text',80)+fields('seats','Passenger seats',p.seats||8,'number',99)+fields('photo','Portrait URL (HTTPS)',p.photo==='van'?'':p.photo,'url',500,true),'Save profile')
 }
 if(a==='edit'){
 const t=data.tours.find(t=>t.id===id)||{active:true,capacity:8,image:'harbour'}
 return form(id?'Edit tour':'Add a tour','tour',hidden('id',id)+fields('title','Tour name',t.title,'text',80)+'<label>Category<select name="category">'+options(categories,t.category)+'</select></label>'+fields('description','Description',t.description,'area',600)+fields('amount','Total price in XCD (blank for quote)',t.amount?t.amount/100:'','text',9,true)+'<label>Duration in minutes<select name="minutes">'+options(Array.from({length:24},(_,i)=>30*(i+1)),t.minutes||120)+'</select></label>'+fields('capacity','Maximum guests',t.limit||t.capacity,'number',99)+picture(t.image)+'<label><input type="checkbox" name="active" '+(t.active?'checked':'')+'> Show on website</label>','Save tour')
 }
 if(a==='customize'){
 const p={...defaults,...data.page}
 return form('Edit website','page','<p>These settings are shared across Island Soul.</p>'+fields('headline','Headline',p.headline,'text',35)+fields('accent','Highlighted line',p.accent,'text',35)+fields('intro','Introduction',p.intro,'area',220)+picture(p.image)+fields('about','About us',p.about,'area',1500)+fields('contact','Public contact (optional)',p.contact,'text',120,true)+fields('whatsapp','WhatsApp with country code (optional)',p.whatsapp,'tel',22,true),'Publish changes')
 }
 if(a==='manage'){
 const list=data.requests.filter(s=>s.date===id&&isActive(s))
 if(!list.length)return form('Block day','block',hidden('date',id)+'<p>'+id+'</p>','Block day')
 return popup('<h3>'+id+'</h3>'+list.map(s=>s.block?btn('release','Reopen day',s.id):trip(s,true)).join(''))
 }
 const s=[...data.requests,...data.history].find(s=>s.id===id)
 if(!s)return
 if(a==='document'||a==='receipt'){
 const label=a==='receipt'?'Receipt':s.status==='Pending'?'Quote':'Invoice'
 return popup('<div class="paper"><strong>Island Soul Taxi &amp; Tours · Grenada</strong><h3>'+tr(label)+' · '+esc(s.ref)+'</h3><p>'+esc(s.name)+'<br>'+esc(s.title)+'<br>'+stamp(s)+'<br>'+esc(s.pickup)+'<br>'+esc((s.stops||[]).join(' → '))+'</p><hr><p>'+tr('Total')+' · '+money(s.amount)+'<br>'+tr('Paid')+' · '+money(s.paid)+(s.paidAt?' ('+s.paidAt+')':'')+'<br>'+tr('Balance')+' · '+money(s.amount-(s.paid||0))+'</p><p>XCD · '+tr(s.status)+'</p>'+btn('print','Print / Save PDF')+'</div>')
 }
 const label={quote:'Set quote',accept:'Accept request',release:s.block?'Reopen day':s.status==='Pending'?'Decline request':'Cancel booking',start:'Start trip',finish:'Complete trip',cancel:'Withdraw request',record:'Record payment'}[a]
 if(!label)return
 const extra=a==='quote'?fields('amount','Quote in XCD',s.amount?s.amount/100:'','text',9):a==='record'?fields('amount','Amount received offline in XCD','','text',9)+hidden('previous',s.paid||0):''
 form(label,a,'<p>'+esc(s.title)+' · '+stamp(s)+'</p>'+hidden('id',id)+hidden('ref',s.ref)+hidden('status',s.status)+extra+(driver?'<p>Contact the guest directly. Email notices are off.</p>':''),label)
 }catch(err){message(err.message)}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,a=f.dataset.action,v=Object.fromEntries(new FormData(f)),submit=e.submitter||f.querySelector('button:last-child')
 if(f.dataset.busy)return
 f.dataset.busy='1';submit.disabled=true
 try{
 if(a==='rename'){
  if(!v.name.trim())throw Error(tr('Display name'))
  return await savePrefs({islandName:v.name.trim()})
 }
 if(a==='login'){
 const email=String(v.email||'').trim()
 if(!email)throw Error('Please enter your email address.')
 const token=await rest('/account/tokens/email',{email,userId:'unique()'})
 emailTokenId=token.$id||token.userId||''
 if(!emailTokenId)throw Error('Could not start email sign-in. Please try again.')
 return form('Check your email','code','<label>One-time code<input name="secret" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></label>','Sign in')
 }
 if(a==='code'){
 await createTokenSession(emailTokenId,String(v.secret||'').trim())
 session=true;expires=0;sessionStorage.driver='yes'
 await refresh(true);openAccount();return
 }
 if(a==='page'||a==='tour')v.image=v.photo==='custom'?v.url.trim():v.photo
 if(a==='tour')v.active=v.active==='on'
 if(a==='request')v.stops=JSON.parse(v.stops)
 if(a==='review')v.rating=Number(v.rating)
 const r=await api(a,v)
 if(a==='request')popup('<h3>Request received</h3><strong>'+v.date+' · '+v.time+' · '+esc(r.ref)+'</strong><p>Save your reference. The driver will review your request.</p>'+btn('close','Done'))
 else{dialog.close();message(a==='review'?tr('Review published'):'Changes saved.')}
 await refresh(true).catch(()=>message('Saved. Refresh to see updates.'))
 if(a==='cancel'||a==='review')trips()
 }catch(err){if(dialog.open)$('#err').textContent=err.message;else message(err.message);refresh().catch(()=>{})}
 finally{submit.disabled=false;delete f.dataset.busy}
})
async function sync(){try{await refresh()}catch(err){
 if(session&&err.status===401){
  session=false;driver=false;jwt='';expires=0;prefs={};prefsLoaded=false
  delete sessionStorage.driver;dialog.close();data.account=null;data.driver=null;data.requests=[];data.history=[]
  showIdentity();$('#portal').hidden=true;$('#panel').hidden=true;$('#home').hidden=false
  await refresh(true).catch(()=>{});return
 }
 message('Unable to refresh availability. Retrying shortly.');if(!data.today)$('#cards').textContent='Reconnecting to the booking service…'}}
function googleLogin(){
 const nonce=crypto.randomUUID()
 sessionStorage.oauthNonce=nonce;sessionStorage.purpose=authPurpose
 const target=location.origin+location.pathname
 const params=new URLSearchParams({project,success:target+'?auth='+nonce,failure:target+'?auth=failed'})
 location.assign(base+'/account/tokens/oauth2/google?'+params)
}
async function start(){
 const args=new URLSearchParams(location.search),state=args.get('auth')
 if(state)history.replaceState(null,'',location.pathname)
 authPurpose=state?sessionStorage.purpose:location.hash==='#driver'?'driver':'trips'
 try{
 if(state){
 const expected=sessionStorage.oauthNonce
 delete sessionStorage.oauthNonce
 const tokenId=args.get('tokenId')||args.get('userId')
 if(!expected||state!==expected||!tokenId||!args.get('secret'))throw Error('Google sign-in was cancelled or expired. Please try again or use an email code.')
 await createTokenSession(tokenId,args.get('secret'))
 sessionStorage.driver='yes'
 }
 if(!state&&!sessionStorage.driver&&location.hash!=='#driver'){
  try{await rest('/account',undefined,'GET');sessionStorage.driver='yes'}catch{}
 }
 if(sessionStorage.driver==='yes'||location.hash==='#driver'){
 session=true;await refresh(true)
 if(state||location.hash==='#driver')openAccount()
 }else await sync()
 }catch(err){
 delete sessionStorage.driver;session=false;jwt='';expires=0
 await sync()
 if(!state&&location.hash==='#driver')login('driver')
 else popup('<h3>Sign in</h3><p>'+esc(err.message)+'</p>'+btn('close','Return to website'))
 }
}

const lang=['fr','es'].includes(localStorage.islandLang)?localStorage.islandLang:'en'
$('#lang').value=lang
$('#lang').onchange=e=>{localStorage.islandLang=e.target.value;sessionStorage.route=JSON.stringify(route);location.reload()}
const words={}
for(const line of `Island map|Carte|Mapa
Tours|Excursions|Excursiones
Availability|Disponibilités|Disponibilidad
My trips|Mes voyages|Mis viajes
Book a tour|Réserver|Reservar
Grenada, West Indies|Grenade, Antilles|Granada, Antillas
Grenada,|Grenade,|Granada,
your way.|à votre façon.|a tu manera.
Explore the Spice Isle with Island Soul. Private tours and taxi rides, from the coast to the rainforest.|Découvrez l’île aux épices avec Island Soul. Excursions privées et taxis de la côte à la forêt tropicale.|Descubre la isla de las especias con Island Soul. Excursiones privadas y taxis desde la costa hasta la selva.
Plan on the map|Créer un itinéraire|Planifica en el mapa
Explore tours|Voir les excursions|Ver excursiones
Interactive island map|Carte interactive|Mapa interactivo
Where would you like to go?|Où voulez-vous aller ?|¿Adónde quieres ir?
Explore stops|Étapes|Paradas
Add stop|Ajouter|Añadir parada
Remove stop|Retirer|Quitar parada
Your route|Votre itinéraire|Tu ruta
Select a pin or choose a stop to start planning.|Choisissez un repère ou une étape pour commencer.|Elige un marcador o una parada para empezar.
Lines show stop order only. Confirm travel time and fees with your driver.|Les lignes indiquent l’ordre des étapes. Confirmez la durée et les frais avec le chauffeur.|Las líneas indican el orden de las paradas. Confirma el tiempo y los costes con tu conductor.
Check custom tour times|Voir les horaires sur mesure|Ver horarios personalizados
Private rides & experiences|Transferts et expériences|Traslados y experiencias
Choose your adventure|Choisissez votre aventure|Elige tu aventura
All|Tout|Todo
Nature|Nature|Naturaleza
Beach|Plage|Playa
Heritage|Patrimoine|Patrimonio
Custom|Sur mesure|A medida
Transfers|Transferts|Traslados
Cruise|Croisière|Crucero
Food|Gastronomie|Gastronomía
Events|Événements|Eventos
Waterfalls & Rainforest|Cascades et forêt tropicale|Cascadas y selva
Beaches & Bays|Plages et baies|Playas y bahías
St. George’s & the Coast|St. George’s et la côte|St. George’s y la costa
Custom island tour|Excursion sur mesure|Excursión a medida
Airport transfer|Transfert aéroport|Traslado al aeropuerto
Cruise excursion|Excursion en escale|Excursión para cruceros
Chocolate & spice|Chocolat et épices|Chocolate y especias
Event transport|Transport événementiel|Transporte para eventos
Explore Annandale Falls and the forest trails around Grand Etang Lake.|Visitez les chutes d’Annandale et les sentiers du Grand Étang.|Explora las cascadas de Annandale y los senderos del lago Grand Etang.
Swim at Grand Anse and spend a quiet afternoon on Morne Rouge Bay.|Nagez à Grand Anse et détendez-vous à Morne Rouge.|Nada en Grand Anse y relájate en la bahía de Morne Rouge.
Explore the Carenage, the market and the hills above the harbour.|Découvrez le Carenage, le marché et les collines du port.|Descubre el Carenage, el mercado y las colinas del puerto.
Tell us about the places you’d like to visit and we’ll plan the route together.|Indiquez vos destinations et préparons le trajet ensemble.|Elige tus destinos y planifiquemos la ruta juntos.
Choose a pickup point for your flight or hotel transfer.|Choisissez un point de départ pour votre vol ou hôtel.|Elige un punto de recogida para tu vuelo u hotel.
Plan your trip around your ship’s departure. Include your all-aboard time.|Précisez votre heure de retour à bord pour organiser le trajet.|Indica la hora de embarque para planificar tu regreso.
Ask about a visit to Belmont Estate and the island’s cocoa traditions.|Découvrez Belmont Estate et les traditions du cacao.|Pregunta por Belmont Estate y la tradición del cacao.
Arrange a ride for a wedding, festival or private gathering.|Réservez votre transport pour un mariage, festival ou événement privé.|Reserva transporte para bodas, festivales o reuniones privadas.
Check availability|Voir les disponibilités|Ver disponibilidad
Price on request|Tarif sur demande|Precio a consultar
Gallery|Galerie|Galería
Next|Suivant|Siguiente
Previous|Précédent|Anterior
Live availability|Disponibilités en direct|Disponibilidad actual
Plan your day|Planifiez votre journée|Planifica tu día
Tour|Excursion|Excursión
Choose a date to see available times. All times are local to Grenada. A request holds your time while your driver reviews it.|Choisissez une date pour voir les horaires locaux de la Grenade. Le créneau est réservé pendant l’examen de votre demande.|Elige una fecha para ver horarios locales de Granada. La hora se reserva mientras el conductor revisa tu solicitud.
A + means there are still times available.|Le signe + indique des créneaux libres.|El signo + indica que todavía hay horarios disponibles.
Free|Libre|Libre
Pending|En attente|Pendiente
Booked|Réservé|Reservado
Unavailable|Indisponible|No disponible
In progress|En cours|En curso
Completed|Terminé|Completado
Cancelled|Annulé|Cancelado
Declined|Refusé|Rechazado
Request a tour|Demander une excursion|Solicitar excursión
Start time|Heure|Hora
guests|personnes|personas
Guests|Personnes|Personas
Pickup location|Lieu de départ|Punto de recogida
Full name|Nom complet|Nombre completo
Email|Courriel|Correo electrónico
Phone (optional)|Téléphone (facultatif)|Teléfono (opcional)
Notes (optional)|Notes (facultatif)|Notas (opcional)
Pending driver approval. No online payment.|Sous réserve d’accord du chauffeur. Aucun paiement en ligne.|Pendiente de aprobación. Sin pago en línea.
Sign in before booking to save this trip to your account.|Connectez-vous avant de réserver pour enregistrer le trajet.|Inicia sesión antes de reservar para guardar tu viaje.
Send request|Envoyer la demande|Enviar solicitud
Request received|Demande reçue|Solicitud recibida
Save your reference. The driver will review your request.|Gardez votre référence. Le chauffeur examinera votre demande.|Guarda tu referencia. El conductor revisará tu solicitud.
Done|Terminé|Listo
Sign in|Connexion|Iniciar sesión
Sign out|Déconnexion|Cerrar sesión
Continue with Google|Continuer avec Google|Continuar con Google
Or request an email code.|Ou demandez un code par courriel.|O solicita un código por correo.
Send login code|Envoyer le code|Enviar código
Check your email|Consultez votre messagerie|Revisa tu correo
One-time code|Code à usage unique|Código de un solo uso
No trips yet.|Aucun voyage.|Aún no hay viajes.
Quote|Devis|Presupuesto
Invoice|Facture|Factura
Paid|Payé|Pagado
Balance|Solde|Saldo
Receipt|Reçu|Recibo
Cancel|Annuler|Cancelar
Withdraw request|Retirer la demande|Retirar solicitud
Print / Save PDF|Imprimer / PDF|Imprimir / PDF
Driver portal|Accès chauffeur|Acceso conductor
About Island Soul|À propos|Acerca de Island Soul
Every turn, a little more Grenada.|La Grenade à chaque détour.|Granada en cada curva.
Island Soul is a taxi and tour company based in Grenada. Tell us where you’re staying, what you want to see and when you need to be back. We’ll plan the route around your day.|Island Soul propose des taxis et des excursions à la Grenade. Indiquez votre hébergement, vos destinations et votre heure de retour pour préparer le trajet.|Island Soul ofrece taxis y excursiones en Granada. Indica tu alojamiento, destinos y hora de regreso para organizar el recorrido.
Walk along the waterfront in St. George’s.|Promenez-vous sur les quais de St. George’s.|Pasea por el puerto de St. George’s.
Look out over the harbour and hills.|Admirez le port et les collines.|Admira el puerto y las colinas.
Spend time on the sand or stop for a swim.|Profitez de la plage et de la baignade.|Relájate en la playa o nada.
Explore a sheltered bay south of Grand Anse.|Visitez une baie abritée au sud de Grand Anse.|Visita una bahía al sur de Grand Anse.
Stop for a walk to the waterfall.|Marchez jusqu’à la cascade.|Camina hasta la cascada.
Explore the forest around the crater lake.|Parcourez la forêt autour du lac.|Explora el bosque junto al lago.
Ask about cocoa, chocolate and estate tours.|Renseignez-vous sur le cacao, le chocolat et les visites.|Pregunta por el cacao, chocolate y visitas.
Take in the northern coastline.|Découvrez la côte nord.|Explora la costa norte.`.split('\n')){
 const [en,fr,es]=line.split('|');words[en]=lang==='fr'?fr:lang==='es'?es:en
}
if(lang!=='en'){
 const labels=[
 ['Driver','Chauffeur','Conductor'],['Customer','Client','Cliente'],
 ['Change photo','Changer la photo','Cambiar foto'],['Remove photo','Supprimer la photo','Quitar foto'],
 ['Edit name','Modifier le nom','Editar nombre'],['Display name','Nom affiché','Nombre visible'],['Save','Enregistrer','Guardar'],
 ['Verified trips','Voyages vérifiés','Viajes verificados'],
 ['Guest reviews','Avis des voyageurs','Opiniones de viajeros'],
 ['Review a trip','Évaluer un voyage','Valorar un viaje'],
 ['Sign in to review','Se connecter pour évaluer','Inicia sesión para opinar'],
 ['review','avis','opinión'],['reviews','avis','opiniones'],
 ['Rating','Note','Puntuación'],['Choose a rating','Choisir une note','Elige una puntuación'],
 ['Your experience','Votre expérience','Tu experiencia'],
 ['Write a review','Donner mon avis','Escribir una opinión'],
 ['Publish review','Publier mon avis','Publicar opinión'],
 ['Review published','Avis publié','Opinión publicada'],
 ['Sign in before booking to review your trip once it’s complete.','Connectez-vous avant de réserver pour donner votre avis après le voyage.','Inicia sesión antes de reservar para opinar al finalizar el viaje.'],
 ['Your rating, comment and tour will be public. Leave out names and contact details.','Votre note, votre commentaire et le circuit seront publics. Évitez les noms et coordonnées.','Tu puntuación, comentario y excursión serán públicos. Omite nombres y datos de contacto.']
 ]
 for(const [en,fr,es] of labels)words[en]=lang==='fr'?fr:es
}
function tr(t){return Object.hasOwn(words,t)?words[t]:t}
function translate(){
 if(lang==='en')return
 const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
 while(w.nextNode()){
 const n=w.currentNode,v=n.nodeValue.trim()
 if(v&&words[v]&&Object.hasOwn(words,v)&&!n.parentElement.closest('#panel,script,#map'))n.nodeValue=n.nodeValue.replace(v,tr(v))
 }
}
document.documentElement.lang=lang
new MutationObserver(translate).observe(dialog,{childList:true,subtree:true})
if(sessionStorage.route){route=JSON.parse(sessionStorage.route);delete sessionStorage.route}
draw();initMap();window.addEventListener('load',initMap)
start();setInterval(()=>{if(!document.hidden)sync()},30000)
window.addEventListener('focus',sync)
