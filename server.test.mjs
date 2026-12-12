import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createApp} from './server.mjs';
import {once} from 'node:events';
import net from 'node:net';
test('catálogo, episódios, intervalos e isolamento',async()=>{
 const probe=net.createServer().listen(0,'127.0.0.1');await once(probe,'listening');const {port}=probe.address();await new Promise(r=>probe.close(r));
 let calls=0;
 const mock=async(u,opt)=>{
  calls++;
  if(u.pathname==='/player_api.php'){
   assert.equal(u.searchParams.get('username'),'secretUSER');
   const a=u.searchParams.get('action');
   const body=a==='get_vod_streams'?[{stream_id:4,name:'Demo',container_extension:'mp4'},{stream_id:5,name:'redirect',container_extension:'mp4'}]:a==='get_series'?[{series_id:6,name:'Série'}]:{episodes:{'1':[{id:77,title:'Ep 1',container_extension:'mp4'}]}};
   return Response.json(body);
  }
  if(u.pathname.endsWith('/5.mp4'))return new Response(null,{status:302,headers:{location:'https://other.invalid/file'}});
  if(u.hostname==='iptv.example')return new Response(null,{status:302,headers:{location:'https://cdn.example/file?stream=temporary'}});
  assert.equal(u.hostname,'cdn.example');assert.equal(opt.headers.Range,'bytes=0-2');
  return new Response('abc',{status:206,headers:{'content-type':'video/mp4','content-range':'bytes 0-2/9','content-length':'3'}});
 };
 const server=createApp({base:'https://iptv.example',user:'secretUSER',password:'secretPASS',port,cdn:['cdn.example'],fetcher:mock});
 server.listen(port,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+port;
 try {
  let r=await fetch(url+'/');assert.equal(r.status,200);assert.match(await r.text(),/LUMIN AI VOD/);
  r=await fetch(url+'/api/catalogo',{headers:{'sec-fetch-site':'cross-site'}});assert.equal(r.status,403);
  r=await fetch(url+'/api/catalogo');let j=await r.json();assert.equal(j.items.length,3);assert.doesNotMatch(JSON.stringify(j),/secret|mp4/);
  await fetch(url+'/api/catalogo');assert.equal(calls,2);
  r=await fetch(url+'/api/serie/6');assert.equal((await r.json()).items[0].id,'77');
  r=await fetch(url+'/api/ver/filme/4',{headers:{Range:'bytes=0-2'}});assert.equal(r.status,206);assert.equal(await r.text(),'abc');
  r=await fetch(url+'/api/ver/episodio/77',{headers:{Range:'bytes=0-2'}});assert.equal(r.status,206);assert.equal(await r.text(),'abc');
  r=await fetch(url+'/api/ver/filme/5');assert.equal(r.status,502);assert.doesNotMatch(await r.text(),/other.invalid|secret/);
  r=await fetch(url+'/api/ver/filme/999');assert.equal(r.status,404);
 }finally{await new Promise(r=>server.close(r));}
});
