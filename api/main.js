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
  let user=null
  if(b.jwt||!['view','request'].includes(action)){
   if(!b.jwt)fail('Driver sign-in required.',401)
   user=await call('/account','GET',undefined,str(b.jwt,5000,10),true)
   if(!user.status||!user.labels.includes('driver'))fail('This account is not an approved driver.',403)
  }
  const uid=user?.$id
  const items=new Map(initial.map(t=>[t.id,t]))
  let after
  do{
   const params=new URLSearchParams()
   for(const [method,v] of [['limit',100],...(after?[['cursorAfter',after]]:[])])params.append('queries[]',JSON.stringify({method,values:[v]}))
   const {rows}=await call(root+'?'+params)
   for(const r of rows)items.set(r.$id,{...JSON.parse(r.payload),id:r.$id})
   after=rows.length===100?rows.at(-1).$id:null
  }while(after)
  const all=[...items.values()],tours=all.filter(t=>t.kind==='tour'),slots=all.filter(t=>t.kind==='slot')
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Grenada'}).format(new Date())
  const date=b.date
  const checkDate=()=>{if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<today||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail('Please choose a valid date in Grenada.')}
  const slotId=owner=>'s'+createHash('sha256').update(owner+'|'+date).digest('hex').slice(0,31)
  if(action==='view'){
   return out({today,page:items.get('page')||{},tours:tours.filter(t=>t.active||t.owner===uid).map(({owner,...t})=>({...t,mine:owner===uid,calendar:Object.fromEntries(slots.filter(s=>s.owner===owner&&s.date>=today).map(s=>[s.date,s.status]))})),driver:user?.name||uid,requests:uid?slots.filter(s=>s.owner===uid):[]})
  }
  const t=tours.find(t=>t.id===b.id)
  if(action==='request'||action==='block'){
   checkDate()
   const block=action==='block'
   if(!block&&!t?.active)fail('This tour is unavailable.')
   const owner=block?uid:t.owner
   const ref='IS-'+randomUUID().slice(0,8).toUpperCase()
   const slot={kind:'slot',owner,ref,date,status:block?'Booked':'Pending',title:block?'Unavailable':t.title,block}
   if(!block){
    const email=str(b.email,200,5)
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail('Check your email address.')
    Object.assign(slot,{email,guests:number(b.guests,t.capacity),pickup:str(b.pickup,180,2),name:str(b.name,100,2),phone:str(b.phone,40),notes:str(b.notes,800),tour:t.id})
   }
   await add(slotId(owner),slot)
   return out({ref})
  }
  if(action==='tour'){
   if(b.id&&t?.owner!==uid)fail('Only the assigned driver can edit this tour.',403)
   const id=t?.id||'t'+randomUUID().replaceAll('-','')
   await save(id,{kind:'tour',owner:uid,title:str(b.title,80,2),description:str(b.description,600,5),duration:str(b.duration,40),price:str(b.price,50),capacity:number(b.capacity,99),image:photo(b.image),active:b.active===true})
  }else if(action==='page'){
   await save('page',{headline:str(b.headline,35,1),accent:str(b.accent,35,1),intro:str(b.intro,220,5),about:str(b.about,1500,5),image:photo(b.image),contact:str(b.contact,120),whatsapp:str(b.whatsapp,22)})
  }else if(['accept','release'].includes(action)){
   const s=items.get(b.id)
   if(s?.kind!=='slot'||s.owner!==uid||s.ref!==b.ref)fail('This booking has changed.',409)
   const {$id:transactionId}=await call(tx,'POST',{ttl:30})
   const path=root+'/'+s.id
   const current=JSON.parse((await call(path+'?transactionId='+transactionId)).payload)
   if(current.ref!==s.ref||current.status!==b.status)fail('Refresh the calendar and try again.',409)
   if(action==='accept'){
    if(current.status!=='Pending')fail('Already booked.')
    await call(path,'PATCH',{transactionId,data:{payload:JSON.stringify({...current,status:'Booked'})}})
   }else await call(path+'?transactionId='+transactionId,'DELETE')
   await call(tx+'/'+transactionId,'PATCH',{commit:true})
  }else fail('Unknown action.')
  return out({ok:true})
 }catch(e){
  if(!e.safe)error(String(e.status||'error')+' '+String(e.message).slice(0,75))
  return res.json({error:e.safe?e.message:e.status===409?'That date has just changed. Please choose another.':e.status===401?'Please sign in again.':'Could not complete the request. Try again shortly.'},e.status||500)
 }
}
