import worker from '../server/worker.mjs'
import assert from 'node:assert/strict'
const origin='https://example.test'
const entries=new Map()
let version=0
const env={BUCKET:{
 async get(key){return entries.get(key)},
 async put(key,body,{onlyIf}){
 const existing=entries.get(key)
 if(onlyIf.etagDoesNotMatch==='*'?existing:existing?.etag!==onlyIf.etagMatches)return null
 const object={etag:'v'+ ++version,json:async()=>JSON.parse(body)}
 entries.set(key,object)
 return object
 }
}}
const data={app:'lahza',version:2,history:[],tasks:[],goal:40}
async function request(user,method='GET',revision='new',from=origin){
 const body=method==='PUT'?JSON.stringify(data):undefined
 const headers={'Content-Type':'application/json',Origin:from,'X-Lahza-Revision':revision}
 if(user&&method!=='GET')headers['X-Lahza-Account']=(await (await request(user)).json()).account
 if(body)headers['Content-Length']=String(Buffer.byteLength(body))
 if(user)headers['oai-authenticated-user-id']=user
 return worker.fetch(new Request(origin+'/api/backup',{method,headers,body}),env)
}
assert.equal((await request(null)).status,401)
assert.equal((await request('a','PUT','new','https://elsewhere.test')).status,403)
assert.equal((await request('a','PUT')).status,200)
assert.deepEqual((await (await request('a')).json()).data,data)
assert.equal((await (await request('b')).json()).data,null)
assert.equal((await request('a','PUT')).status,409)
assert.equal((await request('a','PUT','v1')).status,200)
assert.equal((await request('a','DELETE','v1')).status,409)
assert.equal((await request('a','DELETE','v2')).status,200)
assert.equal((await (await request('a')).json()).data,null)
console.log('PASS simulated storage, guest, cross-origin, account isolation, revision conflict, delete')
