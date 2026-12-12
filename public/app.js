const $=id=>document.getElementById(id);
let items=[],page=0,group=null,current=null;
const saved=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
let favourites=new Set(saved('fav',[])), resume=saved('resume',null);
$('resume').hidden=!resume;
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
async function get(path){const r=await fetch(path,{cache:'no-store'});const j=await r.json();if(!r.ok)throw Error(j.erro);return j.items;}
function render(){
 const q=norm($('search').value.trim()),type=$('type').value;
 const slice=(group??items).filter(x=>norm(x.name).includes(q)&& (group||!type||type===x.kind||type==='fav'&&favourites.has(x.kind+':'+x.id)));
 const pages=Math.max(1,Math.ceil(slice.length/30));page=Math.max(0,Math.min(pages-1,page));
 $('status').textContent=slice.length+' títulos · página '+(page+1)+' de '+pages;
 $('prev').disabled=page===0;$('next').disabled=page+1>=pages;
 const nodes=[];
 if(group){const b=document.createElement('button');b.textContent='← Voltar ao catálogo';b.onclick=()=>{group=null;page=0;render()};nodes.push(b);}
 for(const x of slice.slice(page*30,page*30+30)){
  const wrap=document.createElement('div'),b=document.createElement('button'),star=document.createElement('button');
  b.textContent=(x.season?'T'+x.season+' · ':'')+x.name+(x.year?' · '+x.year:'');b.onclick=()=>open(x);
  const key=x.kind+':'+x.id;star.textContent=favourites.has(key)?'★':'☆';star.setAttribute('aria-label','Alternar favorito: '+x.name);
  star.onclick=()=>{favourites.has(key)?favourites.delete(key):favourites.add(key);localStorage.setItem('fav',JSON.stringify([...favourites]));render()};
  wrap.append(b,star);nodes.push(wrap);
 }
 $('list').replaceChildren(...nodes);
}
async function open(x,at=0){
 if(x.kind==='serie'){try{group=(await get('/api/serie/'+x.id)).map(ep=>({...ep,kind:'episodio',seriesId:x.id}));$('search').value='';page=0;render()}catch(e){$('status').textContent=e.message;}return;}
 current=x;$('now').textContent=x.name;$('playerMessage').textContent='';
 $('screen').hidden=false;$('screen').scrollIntoView();const v=$('video');v.src='/api/ver/'+x.kind+'/'+x.id;v.onloadedmetadata=()=>{if(at>0&&at<v.duration)v.currentTime=at;};
}
$('video').onerror=()=>$('playerMessage').textContent='O vídeo não abriu. Verifica a ligação IPTV, o servidor autorizado ou o formato de vídeo.';
$('video').ontimeupdate=()=>{if(!current||$('video').currentTime<1)return;resume={item:current,at:Math.floor($('video').currentTime)};localStorage.setItem('resume',JSON.stringify(resume));$('resume').hidden=false;};
$('resume').onclick=async()=>{if(!resume)return;try{if(resume.item.seriesId)await get('/api/serie/'+resume.item.seriesId);open(resume.item,resume.at);}catch(e){$('status').textContent=e.message;}};
$('close').onclick=()=>{$('video').pause();$('video').removeAttribute('src');$('video').load();$('screen').hidden=true;current=null;};
$('search').oninput=()=>{page=0;render()};$('type').onchange=()=>{group=null;page=0;render()};
$('prev').onclick=()=>{page--;render()};$('next').onclick=()=>{page++;render()};
async function load(){try{$('status').textContent='A carregar…';items=await get('/api/catalogo');group=null;page=0;render()}catch(e){$('status').textContent=e.message;}}
$('reload').onclick=load;load();
