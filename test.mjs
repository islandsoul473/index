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
const jwt='islandsoul',second='second-driver',date='2098-01-01'
const booking={id:'tour-forest',name:'QA Guest',pickup:'Test stop',date,guests:1,email:'guest@example.com',phone:'',notes:''}
await run('tour',{},401)
await run('page',{jwt:'visitor-test'},403)
await run('request',{...booking,date:'2000-01-01'},400)
await run('request',booking)
await run('request',{...booking,id:'tour-beach'},409)
const pub=await run('view')
assert.equal(pub.tours[0].calendar[date],'Pending')
assert(!JSON.stringify(pub).includes(booking.email))
const slot=(await run('view',{jwt})).requests[0]
assert.equal((await run('view',{jwt:second})).requests.length,0)
await run('accept',{...slot,jwt:second},409)
await run('accept',{...slot,jwt})
assert.equal((await run('view')).tours[1].calendar[date],'Booked')
await run('release',{...slot,jwt},409)
await run('release',{...slot,jwt,status:'Booked'})
assert.equal((await run('view')).tours[1].calendar[date],undefined)
await run('tour',{jwt:second,title:'Private Test',description:'Scenic drive',duration:'2h',price:'EC$100',image:'beach',capacity:3,active:true})
const other=(await run('view')).tours.at(-1)
await run('tour',{...other,jwt},403)
await run('block',{jwt,date})
await run('request',{...booking,id:other.id})
await run('page',{jwt,headline:'Island',accent:'Soul',intro:'Try a tour',image:'beach',about:'Local operators',contact:'',whatsapp:''})
assert.equal((await run('view')).page.headline,'Island')
console.log('Passed booking lifecycle, driver permissions, independent schedules and page editing')
