import {randomUUID,createHash} from 'node:crypto'
const initial=[
 ['forest','Waterfalls & Rainforest','Explore Annandale Falls and the forest trails around Grand Etang Lake.'],
 ['beach','Beaches & Bays','Swim at Grand Anse and spend a quiet afternoon on Morne Rouge Bay.'],
 ['harbour','St. George’s & the Coast','Explore the Carenage, the market and the hills above the harbour.'],
 ['van','Custom island tour','Tell us about the places you’d like to visit and we’ll plan the route together.']
].map(([image,title,description])=>({id:'tour-'+image,kind:'tour',owner:'islandsoul',image,title,description,price:'',duration:'',capacity:8,active:true}))
const root='/tablesdb/island/tables/records/rows',tx='/tablesdb/transactions'
function fail(message,status=400){throw Object.assign(Error(message),{status,safe:true})}
function str(v,n,min=0){if(typeof v!=='string'||v.trim().length<min||v.length>n) fail('Please check all fields.');return v.trim()}
function number(v,max){if(!Number.isInteger(+v)||+v<1||+v>max) fail('Check the group size.');return +v}
const images=['forest','harbour','van','beach']
function photo(v){if(!images.includes(v)&&!/^https:\/\/[^\s"'<>]+$/i.test(str(v,500,1)))fail('Use an HTTPS image link.');return v}
const key=s=>'r'+createHash('sha256').update(s).digest('hex').slice(0,32)
const names=['Airport transfer','Cruise excursion','Chocolate & spice','Event transport']
for(const [i,title] of names.entries())initial.push({...initial[0],id:'ride'+i,title,image:['van','harbour','forest','van'][i],description:['Choose a pickup point for your flight or hotel transfer.','Plan your trip around your ship’s departure. Include your all-aboard time.','Ask about a visit to Belmont Estate and the island’s cocoa traditions.','Arrange a ride for a wedding, festival or private gathering.'][i]})
const categories=['Nature','Beach','Heritage','Custom','Transfers','Cruise','Food','Events']
initial.forEach((t,i)=>Object.assign(t,{category:categories[i],minutes:[180,180,120,240,60,240,240,120][i],amount:0}))
const live=s=>!['Cancelled','Declined'].includes(s.status)
const overlap=(s,start,end)=>live(s)&&start<(s.end??1440)+30&&end+30>(s.start??0)
const clock=n=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
const money=v=>{if(!/^\d{1,6}(\.\d{1,2})?$/.test(String(v)))fail('Enter a valid XCD amount.');return Math.round(+v*100)}
const duration=v=>{const m=number(v,720);if(m%30)fail('Use 30-minute increments.');return m}
const allowedStops=['Carenage','Fort Frederick','Grand Anse','Morne Rouge','Annandale Falls','Grand Etang','Belmont Estate','Levera Beach','Airport']
const profileId=id=>key('profile|'+id)
function available(list,t,date,now){
 const times=[]
 for(let start=360;start+t.minutes<=1200;start+=30){
 if(Date.parse(date+'T'+clock(start)+':00-04:00')<=now)continue
 if(!list.some(s=>s.date===date&&overlap(s,start,start+t.minutes)))times.push(clock(start))
 }
 return times
}
export default async function main({req,res,error}){
 const env=process.env
 async function call(path,method='GET',data,key=req.headers['x-appwrite-key'],jwt=false){
  const r=await fetch(env.APPWRITE_FUNCTION_API_ENDPOINT+path,{method,headers:{'content-type':'application/json','x-appwrite-project':env.APPWRITE_FUNCTION_PROJECT_ID,[jwt?'x-appwrite-jwt':'x-appwrite-key']:key},body:JSON.stringify(data)})
  if(r.status===204)return
  const result=await r.json()
  if(!r.ok)throw Object.assign(Error(result.type),{status:r.status})
  return result
 }
 const add=(id,x)=>call(root,'POST',{rowId:id,data:{payload:JSON.stringify(x)},permissions:[]})
 const save=(id,x)=>call(root+'/'+id,'PUT',{data:{payload:JSON.stringify(x)},permissions:[]})
 const out=x=>res.json(x)
 try{
  const b=typeof req.bodyJson==='object'&&req.bodyJson?req.bodyJson:JSON.parse(req.bodyText||'{}')
  const {action}=b
  let user
  if(b.jwt)user=await call('/account','GET',undefined,str(b.jwt,5000,10),true)
  if(user&&!user.status)fail('Account disabled.',403)
  const uid=user?.$id,driver=user?.labels?.includes('driver')===true
  if(!['view','request','cancel','review'].includes(action)&&!driver)fail('Driver sign-in required.',uid?403:401)
  if(action==='review'&&!uid)fail('Sign in to review a trip.',401)
  const items=new Map(initial.map(t=>[t.id,t])),events=[]
  let after
  do{
   const params=new URLSearchParams()
   for(const [method,v] of [['limit',100],...(after?[['cursorAfter',after]]:[])])params.append('queries[]',JSON.stringify({method,values:[v]}))
   const {rows}=await call(root+'?'+params)
   for(const r of rows){
    const x=JSON.parse(r.payload)
    if(x.kind==='event')events.push(x)
    else items.set(r.$id,{...x,id:r.$id})
   }
   after=rows.length===100?rows.at(-1).$id:null
  }while(after)
  // Each driver-day has a sequence of insert-only events. Two writers reading
  // the same snapshot compete for the same unique ID and only one can commit.
  const revisions=new Map()
  const day=(s)=>s.owner+'|'+s.date
  for(const e of events.sort((a,b)=>a.version-b.version)){
   if(e.version!==(revisions.get(e.day)||0)+1)fail('Calendar is updating. Refresh and try again.',409)
   revisions.set(e.day,e.version)
   items.set(e.target,{...items.get(e.target),...e.patch,id:e.target})
  }
  const append=(s,patch)=>{
   const d=day(s),version=(revisions.get(d)||0)+1
   return add(key('event|'+d+'|'+version),{kind:'event',day:d,version,target:s.id,patch,at:new Date().toISOString()})
  }
  const all=[...items.values()],tours=all.filter(t=>t.kind==='tour'),slots=all.filter(t=>t.kind==='slot')
  const now=Date.now(),today=new Date(now-14400000).toISOString().slice(0,10)
  const date=str(b.date||'',10)
  const month=/^\d{4}-(0[1-9]|1[012])$/.test(b.month||'')?b.month:today.slice(0,7)
  const last=new Date(now+365*86400000-14400000).toISOString().slice(0,10)
  const reviewKey=id=>key('review|'+id)
  const eligible=s=>s.kind==='slot'&&!s.block&&s.status==='Completed'&&s.customer&&s.customer!==s.owner
  if(action==='review'){
   const s=items.get(b.id)
   if(!s||!eligible(s)||s.customer!==uid)fail('Only the customer on a completed trip can review it.',403)
   const id=reviewKey(s.id)
   if(items.has(id))fail('This trip already has a review.',409)
   if(!Number.isInteger(b.rating)||b.rating<1||b.rating>5)fail('Choose a rating from 1 to 5.')
   const comment=str(b.comment,600,1)
   try{
    await add(id,{kind:'review',rating:b.rating,comment,created:now})
   }catch(e){
    if(e.status===409)fail('This trip already has a review.',409)
    throw e
   }
   return out({ok:true})
  }
  if(action==='view'){
   const reviews=[]
   for(const s of slots.filter(eligible)){
    const r=items.get(reviewKey(s.id))
    if(r?.kind==='review')reviews.push({title:s.title,rating:r.rating,comment:r.comment,created:r.created})
   }
   reviews.sort((a,b)=>b.created-a.created)
   const count=reviews.length
   const feedback={count,average:count?reviews.reduce((sum,r)=>sum+r.rating,0)/count:0,
    recent:reviews.slice(0,12).map(({created,...review})=>review)}
   const catalog=tours.filter(t=>t.active||(driver&&t.owner===uid)).map(({owner,...t})=>{
    const profile=items.get(profileId(owner))||{}
    const list=slots.filter(s=>s.owner===owner&&live(s)&&s.date.startsWith(month))
    const calendar={},times={}
    t.minutes=t.minutes||180
    for(let i=1;i<=31;i++){
     const d=month+'-'+String(i).padStart(2,'0')
     if(d<today||d>last||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)continue
     const busy=list.filter(s=>s.date===d)
     times[d]=available(busy,t,d,now)
     calendar[d]=busy.some(s=>s.block)?'Unavailable':busy.some(s=>s.status==='Pending')?'Pending':busy.length?'Booked':times[d].length?'Free':'Unavailable'
    }
    return {...t,capacity:Math.min(t.capacity,profile.seats||99),limit:t.capacity,profile,mine:driver&&owner===uid,calendar,times}
   })
   const mine=driver?slots.filter(s=>s.owner===uid):[]
   return out({version:'0.9.1',feedback,today,month,last,page:items.get('page')||{},tours:catalog,driver:driver?(user.name||'Driver'):null,account:user?{name:user.name,email:user.email}:null,profile:driver?items.get(profileId(uid)):null,requests:mine,history:uid?slots.filter(s=>s.customer===uid&&!s.block).map(s=>({
    ...s,reviewState:eligible(s)?(items.has(reviewKey(s.id))?'published':'available'):null
   })):[]})
  }
  const t=tours.find(t=>t.id===b.id)
  if(['request','block'].includes(action)){
   if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<today||date>last||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail('Choose a valid date within 12 months.')
   const block=action==='block'
   if(!block&&!t?.active)fail('Tour unavailable.')
   const owner=block?uid:t.owner,list=slots.filter(s=>s.owner===owner&&s.date===date&&live(s))
   if(!block&&!available(list,{minutes:t.minutes||180},date,now).includes(b.time))fail('Choose an available start time.',409)
   const start=block?0:+b.time.slice(0,2)*60+ +b.time.slice(3),end=block?1440:start+(t.minutes||180)
   if(list.some(s=>overlap(s,start,end)))fail('This time conflicts with another trip.',409)
   const ref='IS-'+randomUUID().slice(0,8).toUpperCase()
   const slot={id:key(randomUUID()),kind:'slot',owner,ref,date,start,end,status:block?'Unavailable':'Pending',title:block?'Unavailable':t.title,block}
   if(!block){
    const email=str(b.email,200,5)
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Check the email address.')
    const stops=b.stops||[]
    if(!Array.isArray(stops)||stops.length>9||stops.some(x=>!allowedStops.includes(x)))fail('Check your stops.')
    const capacity=Math.min(t.capacity,items.get(profileId(owner))?.seats||99)
    Object.assign(slot,{customer:uid||null,email,guests:number(b.guests,capacity),pickup:str(b.pickup,180,2),name:str(b.name,100,2),phone:str(b.phone,40),notes:str(b.notes,800),tour:t.id,stops,amount:t.amount||0,paid:0})
   }
   await append(slot,slot)
   return out({ref})
  }
  if(action==='profile'){
   await save(profileId(uid),{kind:'profile',name:str(b.name,60,2),bio:str(b.bio,400),vehicle:str(b.vehicle,80,2),seats:number(b.seats,99),photo:photo(b.photo||'van')})
  }else if(action==='tour'){
   if(b.id&&t?.owner!==uid)fail('Only the assigned driver can edit this tour.',403)
   const id=t?.id||'t'+randomUUID().replaceAll('-','')
   if(!categories.includes(b.category))fail('Choose a category.')
   await save(id,{kind:'tour',owner:uid,title:str(b.title,80,2),description:str(b.description,600,5),category:b.category,minutes:duration(b.minutes),amount:money(b.amount||0),capacity:number(b.capacity,99),image:photo(b.image),active:b.active===true})
  }else if(action==='page'){
   await save('page',{headline:str(b.headline,35,1),accent:str(b.accent,35,1),intro:str(b.intro,220,5),about:str(b.about,1500,5),image:photo(b.image),contact:str(b.contact,120),whatsapp:str(b.whatsapp,22)})
  }else{
   const s=items.get(b.id)
   if(s?.kind!=='slot'||s.ref!==b.ref||s.status!==b.status||!live(s))fail('Refresh your bookings and try again.',409)
   if(action==='cancel'){
    if(!uid||s.customer!==uid||s.status!=='Pending')fail('Only your pending requests can be withdrawn.',403)
    await append(s,{status:'Cancelled'})
   }else{
    if(s.owner!==uid)fail('Not your trip.',403)
    const transitions={Pending:{accept:'Booked',release:'Declined'},Booked:{start:'In progress',release:'Cancelled'},'In progress':{finish:'Completed'},Unavailable:{release:'Cancelled'}}
    const status=transitions[s.status]?.[action]
    if(action==='quote'&&s.status==='Pending'&&!s.block){
     const amount=money(b.amount)
     if(!amount)fail('Enter a positive quote.')
     await append(s,{amount})
    }else if(action==='record'&&['Booked','In progress','Completed'].includes(s.status)&&!s.block){
     const amount=money(b.amount)
     if(!amount||amount+(s.paid||0)>(s.amount||0))fail('Check the outstanding balance.')
     if(Number(b.previous)!==(s.paid||0))fail('The balance has changed.',409)
     await append(s,{paid:(s.paid||0)+amount,paidAt:today})
    }else{
     if(typeof status!=='string'||(s.block&&action!=='release')||(s.paid&&action==='release'))fail('This action is unavailable.')
     await append(s,{status})
    }
   }
  }
  return out({ok:true})
 }catch(e){
  if(!e.safe)error(String(e.status||'error')+' '+String(e.message).slice(0,75))
  return res.json({error:e.safe?e.message:e.status===409?'The calendar changed. Refresh and try again.':e.status===401?'Please sign in again.':'Could not complete the request. Try again shortly.'},e.status||500)
 }
}
