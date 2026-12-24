import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync(new URL('./public/app.js',import.meta.url),'utf8')
const tokenHelper=source.slice(source.indexOf('async function createTokenSession('),source.indexOf('async function api('))
const start=source.slice(source.indexOf('async function start()'), source.indexOf('\nconst lang='))
const handler=source.slice(source.indexOf("document.addEventListener('submit'"),source.indexOf('async function sync()'))
function setup(query=''){
 const calls=[],forms=[],popups=[],errors=[],sessionStorage={oauthNonce:'test-nonce',purpose:'trips'}
 let submitHandler,opened=0,rewritten
 const errorNode={}
 const context=vm.createContext({URLSearchParams,Error,String,JSON,
  sessionStorage,location:{search:query,pathname:'/',hash:''},history:{replaceState:(...v)=>{rewritten=v}},
  rest:async(path,body)=>{calls.push([path,body]);return path==='/account/tokens/email'?{$id:'modern-token',userId:'legacy-token'}:{}},
  refresh:async()=>{},sync:async()=>{},openAccount:()=>opened++,popup:v=>popups.push(v),
  form:(...v)=>forms.push(v),login:()=>{},esc:String,btn:()=>'',message:v=>errors.push(v),
  tr:v=>v,dialog:{open:true},$:()=>errorNode,
  document:{addEventListener:(name,fn)=>{if(name==='submit')submitHandler=fn}},
  FormData:class {constructor(form){this.values=form.values} [Symbol.iterator](){return Object.entries(this.values)[Symbol.iterator]()}},
  authPurpose:'trips',emailTokenId:'',session:false,expires:0,jwt:''})
 vm.runInContext(tokenHelper+'\n'+start+'\n'+handler,context)
 return {calls,forms,popups,errors,sessionStorage,errorNode,context,get opened(){return opened},get rewritten(){return rewritten},async submit(action,values){await submitHandler({preventDefault(){},target:{dataset:{action},values},submitter:{disabled:false}})}}
}
const assertExchange=(calls,id,secret)=>{const exchange=calls.find(c=>c[0]==='/account/sessions/token');assert(exchange);assert.equal(exchange[1].tokenId,id);assert.equal(exchange[1].secret,secret);assert(!calls.some(c=>c[0]==='/account/sessions'))}
for(const key of ['tokenId','userId']){
 const h=setup('?auth=test-nonce&'+key+'=callback-token&secret=mock-secret')
 await vm.runInContext('start()',h.context)
 assertExchange(h.calls,'callback-token','mock-secret')
 assert.equal(h.opened,1)
 assert.equal(h.rewritten[2],'/')
 assert.equal(h.sessionStorage.oauthNonce,undefined)
}
const invalid=setup('?auth=incorrect-nonce&tokenId=callback-token&secret=mock-secret')
await vm.runInContext('start()',invalid.context)
assert.equal(invalid.calls.length,0)
assert.match(invalid.popups[0],/cancelled or expired/)
const noToken=setup('?auth=test-nonce&secret=mock-secret')
await vm.runInContext('start()',noToken.context)
assert.equal(noToken.calls.length,0)
assert.match(noToken.popups[0],/cancelled or expired/)
const email=setup()
await email.submit('login',{email:' visitor@example.com '})
assert.equal(email.calls[0][0],'/account/tokens/email')
assert.equal(email.calls[0][1].email,'visitor@example.com')
assert.equal(email.forms[0][1],'code')
await email.submit('code',{secret:'123456'})
assertExchange(email.calls,'modern-token','123456')
assert.equal(email.opened,1)
const empty=setup()
await empty.submit('login',{email:'  '})
assert.equal(empty.calls.length,0)
assert.match(empty.errorNode.textContent,/enter your email/)
console.log('Passed Google token and legacy callback, state validation, URL cleanup, email-code exchange, and missing-email validation')
