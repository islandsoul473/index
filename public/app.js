'use strict'
const $=s=>document.querySelector(s), dialog=$('dialog'), base='https://nyc.cloud.appwrite.io/v1',project='6b29efd00017f6bf6cb6'
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const assetRoot=new URL('.',document.currentScript.src).href
const photoUrl=v=>v.startsWith('https://')?v:assetRoot+v+'.webp'
const image=v=>esc(photoUrl(v))
const btn=(doIt,label,id='',style='')=>'<button type="button" class="'+style+'" data-do="'+doIt+'" data-id="'+esc(id)+'">'+esc(label)+'</button>'
const fields=(key,label,v='',type='text',max=100,optional=false)=>'<label>'+label+(type==='area'?'<textarea name="'+key+'" maxlength="'+max+'" '+(optional?'':'required')+'>'+esc(v)+'</textarea>':'<input type="'+type+'" name="'+key+'" value="'+esc(v)+'" maxlength="'+max+'" '+(type==='number'?'min="1" max="'+max+'" ':'')+(optional?'':'required')+'>')+'</label>'
const defaults={headline:'Grenada,',accent:'your way.',intro:$('#intro').textContent,about:$('#story').textContent,image:'harbour',contact:'',whatsapp:''}
let data={tours:[],requests:[],page:{}},selected='',month='',userId='',jwt='',expires=0,slide=0,session=false,driver=false,timer,seq=0
async function rest(path,body,method='POST'){
 const h={'X-Appwrite-Project':project,'Content-Type':'application/json'}
 if(sessionStorage.fallback)h['X-Fallback-Cookies']=sessionStorage.fallback
 const r=await fetch(base+path,{method,headers:h,credentials:'include',body:body&&JSON.stringify(body)})
 const cookies=r.headers.get('x-fallback-cookies')
 if(cookies)sessionStorage.fallback=cookies
 const result=r.status===204?{}:await r.json()
 if(!r.ok)throw Error(result.message||'Please try again.')
 return result
}
async function api(action,values={}){
 if(session&&Date.now()>expires){jwt=(await rest('/account/jwts',{})).jwt;expires=Date.now()+600000}
 const r=await rest('/functions/booking/executions',{body:JSON.stringify({...values,action,jwt:session?jwt:''}),async:false,method:'POST',headers:{'content-type':'application/json'}})
 if(!r.responseBody)throw Error('Service unavailable. Try again shortly.')
 const result=JSON.parse(r.responseBody)
 if(result.error)throw Error(result.error)
 return result
}
function message(m){clearTimeout(timer);$('#message').textContent=m;$('#message').hidden=false;timer=setTimeout(()=>$('#message').hidden=true,5500)}
function popup(html){$('#body').innerHTML=html+'<p role="alert" id="err"></p>';dialog.showModal();dialog.scrollTop=0}
function form(title,action,html,label){popup('<h3>'+esc(title)+'</h3><form data-action="'+action+'">'+html+'<button>'+label+'</button></form>')}
function calendar(target,status,manage){
 const first=new Date(month+'-01T12:00:00Z'),count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
 let html='<div class="row"><button aria-label="Previous month" data-do="earlier" '+(month<=data.today.slice(0,7)?'disabled':'')+'>‹</button><strong>'+first.toLocaleString('en',{month:'long',year:'numeric',timeZone:'UTC'})+'</strong><button aria-label="Next month" data-do="later">›</button></div><div class="week">'+['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=>'<b>'+d+'</b>').join('')+'<span></span>'.repeat(first.getUTCDay())
 for(let i=1;i<=count;i++){
 const date=month+'-'+String(i).padStart(2,'0'),s=date<data.today?'past':status[date]||'Free'
 html+='<button title="'+date+' · '+s+'" aria-label="'+date+' '+s+'" class="'+s+'" data-do="'+(manage?'manage':'book')+'" data-id="'+date+'" '+(s==='past'||(!manage&&s!=='Free')?'disabled':'')+'>'+i+'</button>'
 }
 $(target).innerHTML=html+'</div>'
}
function dates(){
 const t=data.tours.find(t=>t.id===selected)
 $('#days').hidden=!t
 $('#details').textContent=t?[t.title,t.price||'Price on request',t.duration,'Up to '+t.capacity+' guests'].filter(Boolean).join(' · '):'No tours currently available.'
 if(t)calendar('#days',t.calendar,false)
 if(driver)calendar('#driverDays',Object.fromEntries(data.requests.map(s=>[s.date,s.status])),true)
}
function card(t,mine){return '<article><img loading="lazy" referrerpolicy="no-referrer" src="'+image(t.image)+'" alt=""><h3>'+esc(t.title)+'</h3><b>'+esc([mine&&!t.active?'Hidden':'',t.duration,t.price||'Price on request'].filter(Boolean).join(' · '))+'</b><p>'+esc(t.description)+'</p>'+btn(mine?'edit':'plan',mine?'Edit tour':'Check availability',t.id)+'</article>'}
function render(){
 const p={...defaults,...data.page}
 for(const k of ['intro','headline','accent'])$('#'+k).textContent=p[k]
 $('#story').textContent=p.about
 $('#hero').src=photoUrl(slide?['','beach','forest'][slide]:p.image)
 const phone=p.whatsapp.replace(/\D/g,'')
 $('#contact').innerHTML=esc(p.contact)+(phone?' · <a href="https://wa.me/'+phone+'">WhatsApp us</a>':'')
 const tours=data.tours.filter(t=>t.active)
 $('#cards').innerHTML=tours.map(t=>card(t,false)).join('')||'No tours currently available.'
 if(!tours.some(t=>t.id===selected))selected=tours[0]?.id||''
 $('#tour').innerHTML=tours.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.title)+'</option>').join('')
 $('#tour').value=selected
 $('#panel').hidden=!driver;$('#home').hidden=driver
 if(driver){
 $('#welcome').textContent=data.driver
 $('#myTours').innerHTML=data.tours.filter(t=>t.mine).map(t=>card(t,true)).join('')||'Add a tour to start receiving requests.'
 $('#inbox').innerHTML=data.requests.filter(s=>!s.block).sort((a,b)=>a.date.localeCompare(b.date)).map(s=>'<article id="'+s.id+'"><strong>'+s.date+' · '+s.status+'</strong><br>'+esc(s.title)+' · '+esc(s.ref)+'<p>'+esc(s.name)+' · '+s.guests+' guests<br>Pickup · '+esc(s.pickup)+'<br>'+esc(s.notes)+'</p><p><a href="mailto:'+esc(encodeURIComponent(s.email))+'">'+esc(s.email)+'</a> '+esc(s.phone)+'</p><div class="actions">'+(s.status==='Pending'?btn('accept','Accept',s.id):'')+btn('release',s.status==='Booked'?'Cancel booking':'Decline',s.id,'line')+'</div></article>').join('')||'No requests yet.'
 }
 dates()
}
async function refresh(force=false){
 const version=++seq,r=await api('view')
 if(version!==seq)return
 if(!month||month<r.today.slice(0,7))month=r.today.slice(0,7)
 if(force||JSON.stringify(data)!==JSON.stringify(r)){data=r;render()}
}
function picture(v){return '<label>Photo<select name="photo">'+['harbour','forest','beach','van','custom'].map(k=>'<option '+(v===k||k==='custom'&&v.startsWith('https://')?'selected':'')+'>'+k+'</option>').join('')+'</select></label>'+fields('url','Custom photo URL (HTTPS)',v.startsWith('https://')?v:'','url',500,true)}
function booking(date){
 const t=data.tours.find(t=>t.id===selected)
 form('Request a tour','request','<strong>'+esc(t.title)+' · '+date+'</strong><input type="hidden" name="date" value="'+date+'"><input type="hidden" name="id" value="'+esc(t.id)+'">'+fields('guests','Guests · maximum '+t.capacity,1,'number',t.capacity)+fields('pickup','Pickup location','','text',180)+fields('name','Full name')+fields('email','Email','','email',200)+fields('phone','Phone (optional)','','tel',40,true)+fields('notes','Preferred time and notes (optional)','','area',800,true)+'<p>Island Soul will use these details to arrange your trip. Your date stays pending until your driver accepts. No online payment.</p>','Send request')
}
$('#tour').onchange=e=>{selected=e.target.value;dates()}
document.querySelectorAll('.legend').forEach(x=>x.innerHTML=['Free','Pending','Booked'].map(k=>'<span class="'+k+'">'+k+'</span>').join(''))
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-do]');if(!b)return
 const {do:a,id}=b.dataset
 try{
 if(a==='google')return googleLogin();if(a==='close')return dialog.close()
 if(a==='next'||a==='prev'){slide=(slide+(a==='next'?1:2))%3;render()}
 if(a==='earlier'||a==='later'){let d=new Date(month+'-01T12:00Z');d.setUTCMonth(d.getUTCMonth()+(a==='later'?1:-1));month=d.toISOString().slice(0,7);dates()}
 if(a==='plan'||a==='home'){driver=false;if(id)selected=id;render();location.hash=a==='plan'?'calendar':'home';$('#'+(a==='plan'?'calendar':'home')).scrollIntoView()}
 if(a==='book')booking(id)
 if(a==='driver'){e.preventDefault();
 if(session&&data.driver){driver=true;render();scrollTo(0,0);return}
 form('Driver sign-in','login',btn('google','Continue with Google','','line')+'<p>Or request an email code. Use the email address on your approved Island Soul driver account.</p>'+fields('email','Email address','','email',200),'Send login code')
 }
 if(a==='logout'){try{await rest('/account/sessions/current',undefined,'DELETE')}finally{sessionStorage.clear();location.replace('./')}}
 if(a==='edit'){
 const t=data.tours.find(t=>t.id===id)||{active:true,capacity:8,image:'harbour'}
 form(id?'Edit tour':'Add a tour','tour','<input type="hidden" name="id" value="'+esc(id)+'">'+fields('title','Tour name',t.title,'text',80)+fields('description','Tour description',t.description,'area',600)+fields('price','Price with currency (optional)',t.price,'text',50,true)+fields('duration','Duration (optional)',t.duration,'text',40,true)+fields('capacity','Maximum guests',t.capacity,'number',99)+picture(t.image)+'<label><input type="checkbox" name="active" '+(t.active?'checked':'')+'> Show on website</label>','Save tour')
 }
 if(a==='customize'){
 const p={...defaults,...data.page}
 form('Edit website','page','<p>These settings are shared across Island Soul.</p>'+fields('headline','Headline',p.headline,'text',35)+fields('accent','Highlighted line',p.accent,'text',35)+fields('intro','Introduction',p.intro,'area',220)+picture(p.image)+fields('about','About us',p.about,'area',1500)+fields('contact','Public contact (optional)',p.contact,'text',120,true)+fields('whatsapp','WhatsApp with country code (optional)',p.whatsapp,'tel',22,true),'Publish changes')
 }
 if(['manage','accept','release'].includes(a)){
 const s=data.requests.find(s=>a==='manage'?s.date===id:s.id===id)
 if(s&&!s.block&&a==='manage')return document.getElementById(s.id).scrollIntoView({block:'center'})
 const action=!s?'block':a==='accept'?'accept':'release'
 const label=!s?'Block this date':s.block?'Reopen this date':a==='accept'?'Accept booking':s.status==='Pending'?'Decline request':'Cancel booking'
 form(label,action,'<p>'+esc(s?.date||id)+' · '+esc(s?.name||'Driver calendar')+'</p>'+(s&&!s.block?'<p>Contact the guest directly. No automatic email is sent.'+(action==='release'?' This removes the request and frees the day.':'')+'</p>':'')+Object.entries(s?{id:s.id,ref:s.ref,status:s.status}:{date:id}).map(([k,v])=>'<input type="hidden" name="'+k+'" value="'+esc(v)+'">').join(''),label)
 }
 }catch(err){message(err.message)}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,a=f.dataset.action,v=Object.fromEntries(new FormData(f)),submit=f.querySelector('button')
 submit.disabled=true
 try{
 if(a==='login'){
 const token=await rest('/account/tokens/email',{email:v.email,userId:'unique()'})
 userId=token.userId
 return form('Check your email','code',fields('secret','One-time code','','text',64),'Sign in')
 }
 if(a==='code'){
 await rest('/account/sessions',{userId,secret:v.secret.trim()})
 session=true;expires=0;sessionStorage.driver='yes'
 try{await refresh(true);driver=true;render();dialog.close();scrollTo(0,0)}catch(err){delete sessionStorage.driver;session=false;await rest('/account/sessions/current',undefined,'DELETE').catch(()=>{});throw err}
 return
 }
 if(v.photo)v.image=v.photo==='custom'?v.url.trim():v.photo
 if(a==='tour')v.active=v.active==='on'
 const r=await api(a,v)
 if(a==='request')popup('<h3>Request received</h3><strong>'+v.date+' · '+esc(r.ref)+'</strong><p>Your date is pending. Save this reference while your driver reviews your request.</p>'+btn('close','Done'))
 else{dialog.close();message('Changes saved.')}
 refresh(true).catch(()=>message('Saved. Refresh to see updates.'))
 }catch(err){if(dialog.open)$('#err').textContent=err.message;else message(err.message);if(a==='request')refresh().catch(()=>{})}
 finally{submit.disabled=false}
})
async function sync(){try{await refresh()}catch{message('Unable to refresh availability. Retrying shortly.');if(!data.today)$('#cards').textContent='Reconnecting to the booking service…'}}
start()
setInterval(()=>{if(!document.hidden)sync()},30000)
window.addEventListener('focus',sync)
function googleLogin(){
 const nonce=crypto.randomUUID()
 sessionStorage.oauthNonce=nonce
 const target=location.origin+location.pathname
 const params=new URLSearchParams({project,success:target+'?auth='+nonce,failure:target+'?auth=failed'})
 location.assign(base+'/account/tokens/oauth2/google?'+params)
}
async function start(){
 const args=new URLSearchParams(location.search),state=args.get('auth')
 if(state)history.replaceState(null,'',location.pathname)
 try{
 if(state){
 const expected=sessionStorage.oauthNonce
 delete sessionStorage.oauthNonce
 if(!expected||state!==expected||!args.get('userId')||!args.get('secret'))throw Error('Google sign-in was cancelled or expired. Please try again or use an email code.')
 await rest('/account/sessions',{userId:args.get('userId'),secret:args.get('secret')})
 sessionStorage.driver='yes'
 }
 if(sessionStorage.driver==='yes'||location.hash==='#driver'){
 session=true
 await refresh(true)
 driver=true;render();scrollTo(0,0);sessionStorage.driver='yes'
 }else await sync()
 }catch(err){
 delete sessionStorage.driver
 if(session&&jwt)await rest('/account/sessions/current',undefined,'DELETE').catch(()=>{})
 session=false;jwt='';expires=0
 await sync()
 if(!state&&location.hash==='#driver')$('footer button').click()
 else popup('<h3>Driver sign-in</h3><p>'+esc(err.message)+'</p>'+btn('close','Return to website'))
 }
}
