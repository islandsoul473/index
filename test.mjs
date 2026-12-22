import assert from 'node:assert/strict'
import main from './api/main.js'
const rows=new Map()
process.env.APPWRITE_FUNCTION_API_ENDPOINT='https://example.invalid'
global.fetch=async(url,{method,body,headers})=>{
 const reply=(o,status=200)=>Response.json(o,{status})
 const path=new URL(url).pathname
 if(path==='/account')return reply({$id:headers['x-appwrite-jwt'],labels:headers['x-appwrite-jwt']==='visitor-test'?[]:['driver'],status:true})
 if(path.includes('transactions'))return reply({$id:'txn'})
 const b=JSON.parse(body||'{}')
 const id=b.rowId||path.split('/').at(-1)
 if(method==='GET')return reply(id==='rows'?{rows:[...rows.values()]}:rows.get(id))
 if(method==='POST'&&rows.has(id))return reply({type:'conflict'},409)
 if(method==='DELETE')rows.delete(id)
 else rows.set(id,{$id:id,...b.data})
 return reply({})
}
async function run(action,values={},status=200){
 const result=await main({req:{bodyJson:{...values,action},headers:{}},res:{json:(body,code=200)=>({body,code})},error:()=>{}})
 assert.equal(result.code,status,JSON.stringify(result.body))
 return result.body
}
const jwt='islandsoul',second='second-driver',date=new Date(Date.now()+7*86400000).toISOString().slice(0,10),month=date.slice(0,7)
const booking={id:'tour-forest',name:'QA Guest',pickup:'Test stop',date,guests:1,email:'guest@example.com',phone:'',notes:'',time:'09:00',stops:['Grand Etang'],jwt:'visitor-test'}
await run('tour',{},401)
await run('page',{jwt:'visitor-test'},403)
await run('request',{...booking,date:'2000-01-01'},400)
await run('request',booking)
await run('request',{...booking,id:'tour-beach',time:'12:00'},409)
const pub=await run('view',{month})
assert.equal(pub.tours[0].calendar[date],'Pending')
assert(!JSON.stringify(pub).includes(booking.email))
assert(pub.tours[0].times[date].includes('12:30'))
await run('request',{...booking,time:'12:30'})
const slot=(await run('view',{jwt})).requests[0]
assert.equal((await run('view',{jwt:second})).requests.length,0)
assert.equal((await run('view',{jwt:booking.jwt})).history.length,2)
await run('accept',{...slot,jwt:second},403)
await run('quote',{...slot,jwt,amount:'75.00'})
await run('accept',{...slot,jwt})
await run('release',{...slot,jwt},409)
await run('record',{...slot,status:'Booked',jwt,amount:'86',previous:0},400)
await run('record',{...slot,status:'Booked',jwt,amount:'25',previous:0})
await run('start',{...slot,status:'Booked',jwt})
await run('finish',{...slot,status:'In progress',jwt})
const history=(await run('view',{jwt:booking.jwt})).history
assert.equal(history[0].paid,2500)
assert.equal(history[0].status,'Completed')
await run('cancel',{...history[1],jwt:booking.jwt})
await run('tour',{jwt:second,title:'Private Test',description:'Scenic drive',minutes:120,amount:'100',image:'beach',capacity:3,category:'Custom',active:true})
const other=(await run('view')).tours.at(-1)
await run('tour',{...other,jwt},403)
await run('request',{...booking,id:other.id})
await run('profile',{jwt:second,bio:'Driver',name:'Second',seats:2,vehicle:'Car'})
assert.equal((await run('view')).tours.at(-1).capacity,2)
await run('page',{jwt,headline:'Island',accent:'Soul',intro:'Try a tour',image:'beach',about:'Local operators',contact:'',whatsapp:''})
assert.equal((await run('view')).page.headline,'Island')
const race=await Promise.allSettled([run('request',{...booking,time:'15:00'}),run('request',{...booking,time:'15:00'})])
assert.equal(race.filter(r=>r.status==='fulfilled').length,1)
console.log('Passed booking, permissions, simultaneous writes, time buffers, payments ledger, profiles, trips and page tests')
