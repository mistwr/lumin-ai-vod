import http from 'node:http';
import fs from 'node:fs/promises';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
const files = {'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8']};
const formats = new Set(['mp4','mkv','webm','m4v','ts','mov']);
const entryId = x => /^\d{1,14}$/.test(String(x??'')) ? String(x) : '';
const clean = s => String(s??'').slice(0,240);
export function createApp({base,user,password,cdn=[],fetcher=fetch,port=8077}){
 const provider = new URL(base);
 if(provider.protocol!=='https:'||provider.username||provider.password||provider.pathname!=='/'||provider.search||provider.hash)throw Error('IPTV_URL deve ser uma origem HTTPS.');
 if(!user||!password)throw Error('Preenche IPTV_USER e IPTV_PASSWORD localmente.');
 const allowed = new Set(cdn.map(h=>h.trim().toLowerCase()).filter(x=>/^[a-z0-9.-]+$/.test(x)));
 let cache = null, pending = null, expiry=0; const episodes=new Map();
 async function api(action,id){
  const u=new URL('/player_api.php',provider);
  u.search=new URLSearchParams({username:user,password,action,...(id?{series_id:id}:{})});
  const r=await fetcher(u,{redirect:'error',signal:AbortSignal.timeout(22000)});
  if(!r.ok||!r.headers.get('content-type')?.includes('json'))throw Error('provider');
  const chunks=[];let total=0;
  for await (const part of r.body){total+=part.byteLength;if(total>45e6)throw Error('catalog-size'); chunks.push(Buffer.from(part));}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
 }
 async function catalog(){
  if(cache&&expiry>Date.now())return cache;
  if(!pending) pending=(async()=>{
   const movies=await api('get_vod_streams'), series=await api('get_series');
   if(!Array.isArray(movies)||!Array.isArray(series))throw Error('catalog');
   const map=new Map();
   for(const [kind,source] of [['filme',movies],['serie',series]])for(const v of source){
    const id=entryId(kind==='filme'?v.stream_id:v.series_id);
    const ext=String(v.container_extension??'').toLowerCase();
    if(!id||kind==='filme'&&!formats.has(ext))continue;
    map.set(kind+':'+id,{id,kind,name:clean(v.name)||'Sem título',year:clean(v.year||v.releaseDate).slice(0,4),ext});
   }
   cache=map;expiry=Date.now()+5*60000;return map;
  })().finally(()=>{pending=null;});
  return pending;
 }
 async function watch(req,res,kind,id,ext){
  const path=kind==='episodio'?'series':'movie';
  const u=new URL('/'+path+'/'+encodeURIComponent(user)+'/'+encodeURIComponent(password)+'/'+id+'.'+ext,provider);
  const hh={};const range=req.headers.range;
  if(range&&!/^bytes=\d+-\d*$|^bytes=-\d+$/.test(range)){res.writeHead(416);return res.end();}
  if(range)hh.Range=range;
  let r=await fetcher(u,{redirect:'manual',headers:hh,signal:AbortSignal.timeout(30000)});
  if([301,302,303,307,308].includes(r.status)){
   const loc=r.headers.get('location');await r.body?.cancel();
   if(!loc)throw Error('cdn');
   const dest=new URL(loc,u);const plain=decodeURIComponent(dest.href);
   if(dest.protocol!=='https:'||dest.port&&dest.port!=='443'||dest.username||dest.password||
      !allowed.has(dest.hostname)||plain.includes(password)||plain.includes(user))throw Error('cdn');
   r=await fetcher(dest,{redirect:'error',headers:hh,signal:AbortSignal.timeout(6*3600000)});
  }
  if(![200,206,416].includes(r.status)){await r.body?.cancel();throw Error('upstream');}
  const ct=r.headers.get('content-type')||'';
  if(!/^(video\/|application\/octet-stream)/i.test(ct)){await r.body?.cancel();throw Error('media');}
  for(const key of ['content-type','content-range','content-length','accept-ranges']){const val=r.headers.get(key);if(val)res.setHeader(key,val);}
  res.writeHead(r.status);if(!r.body)return res.end();
  const stream=Readable.fromWeb(r.body);res.on('close',()=>stream.destroy());
  try{await pipeline(stream,res);}catch{/* client closed */}
 }
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'none'");
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  if(req.headers.host!==('127.0.0.1:'+port)||req.headers['sec-fetch-site']==='cross-site')return reply(403,{erro:'Acesso local apenas.'});
  if(req.method!=='GET')return reply(405,{erro:'Método não permitido.'});
  const url=new URL(req.url,'http://127.0.0.1'); const pathname=url.pathname;
  try{
   if(files[pathname]){const [f,mime]=files[pathname];res.writeHead(200,{'Content-Type':mime});return res.end(await fs.readFile(new URL('./public/'+f,import.meta.url)));}
   if(pathname==='/api/catalogo'){const c=await catalog();return reply(200,{items:[...c.values()].map(({ext,...v})=>v)});}
   const series=pathname.match(/^\/api\/serie\/(\d{1,14})$/);
   if(series){
    const c=await catalog();if(!c.has('serie:'+series[1]))return reply(404,{erro:'Série indisponível.'});
    const result=await api('get_series_info',series[1]);const list=[];
    for(const [season,values] of Object.entries(result.episodes??{}))if(Array.isArray(values))for(const v of values){
      const id=entryId(v.id);const ext=String(v.container_extension??'').toLowerCase();if(!id||!formats.has(ext))continue;
      if(episodes.size>=30000)episodes.delete(episodes.keys().next().value);
      episodes.set(id,ext);list.push({id,season:clean(season).slice(0,4),name:clean(v.title)||'Episódio '+clean(v.episode_num)});
    }
    return reply(200,{items:list});
   }
   const play=pathname.match(/^\/api\/ver\/(filme|episodio)\/(\d{1,14})$/);
   if(play){const ext=play[1]==='filme'?(await catalog()).get('filme:'+play[2])?.ext:episodes.get(play[2]);
    if(!ext)return reply(404,{erro:'Vídeo indisponível.'});return await watch(req,res,play[1],play[2],ext);}
   return reply(404,{erro:'Página inexistente.'});
  }catch{if(res.headersSent)return res.destroy();return reply(502,{erro:'O fornecedor não respondeu ou o servidor de vídeo não está autorizado.'});}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const port=Number(process.env.PORT||8077);
 createApp({base:process.env.IPTV_URL,user:process.env.IPTV_USER,password:process.env.IPTV_PASSWORD,cdn:(process.env.IPTV_CDN_HOSTS||'').split(','),port})
  .listen(port,'127.0.0.1',()=>console.log('LUMIN AI VOD: http://127.0.0.1:'+port));
}
