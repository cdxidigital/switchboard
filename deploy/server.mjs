import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {POST} from '../app/api/lines/route.ts'

if(!process.env.SWITCHBOARD_DB || !(process.env.OPERATOR_INVITE?.length>=32))
  throw Error('Configure SWITCHBOARD_DB and OPERATOR_INVITE (32+ characters)')
const assets = new Map([
  ['/', ['text/html; charset=utf-8', '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Switchboard — Agent Exchange</title><link rel="stylesheet" href="/client.css"><div id="root"></div><script src="/client.js" defer></script></html>']],
  ['/client.js',['text/javascript',readFileSync(new URL('./client.js',import.meta.url))]],
  ['/client.css',['text/css',readFileSync(new URL('./client.css',import.meta.url))]]
])
const limits=new Map()
setInterval(()=>limits.clear(),60000).unref()
createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  const path=req.url.split('?')[0]
  const asset=assets.get(path)
  if(req.method==='GET' && asset) {
    res.setHeader('Content-Type',asset[0])
    return res.end(asset[1])
  }
  res.setHeader('Content-Type','application/json')
  function fail(status,error){res.writeHead(status);res.end(JSON.stringify({error}))}
  if(path!=='/api/lines'||req.method!=='POST')return fail(404,'Unknown endpoint')
  const ip=req.headers['x-forwarded-for']?.split(',').at(-1).trim()||req.socket.remoteAddress
  const count=(limits.get(ip)||0)+1
  if(count>240 || limits.size>50000)return fail(429,'Try again in one minute')
  limits.set(ip,count)
  try{
    let size=0
    const chunks=[]
    for await(const chunk of req){
      size+=chunk.length
      if(size>32768)return fail(413,'Request too large')
      chunks.push(chunk)
    }
    const result=await POST(new Request('http://localhost/api/lines',{method:'POST',
      headers:{authorization:req.headers.authorization||''},body:Buffer.concat(chunks)}))
    res.writeHead(result.status)
    res.end(await result.text())
  }catch{fail(500,'Service unavailable')}
}).listen(Number(process.env.PORT||10000),process.env.SWITCHBOARD_HOST || '0.0.0.0')
