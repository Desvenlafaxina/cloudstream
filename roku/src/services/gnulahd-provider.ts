import { findPublishedMediaUrls } from "./published-media-urls";
import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { CloudStreamMediaType, MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
import { resolvePublicMediaEmbed } from "./lamovie-provider";

const BASE = "https://ww3.gnulahd.nu";
const HEADERS = { Accept: "text/html,application/json,*/*", "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36" };
const ROWS = [
  ["movies", "Películas", "/ver/peliculas/"],
  ["drama", "Drama", "/ver/peliculas/?genero=drama"],
  ["comedy", "Comedia", "/ver/peliculas/?genero=comedia"],
  ["action", "Acción", "/ver/peliculas/?genero=accion"],
  ["horror", "Terror", "/ver/peliculas/?genero=terror"],
  ["anime", "Anime", "/ver/anime/"],
  ["series", "Series", "/ver/series/"],
];
function abs(value?: string): string | undefined { if (!value) return; return /^https?:/i.test(value) ? value : BASE + (value.startsWith("/") ? value : "/" + value); }
function text(value: string): string { return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g,"&").replace(/&#039;|&apos;/g,"'").replace(/&quot;/g,'"').replace(/&#x([\da-f]+);/gi,(_,x:string)=>String.fromCharCode(parseInt(x,16))).replace(/&#(\d+);/g,(_,x:string)=>String.fromCharCode(Number(x))).replace(/\s+/g," ").trim(); }
async function get(url:string,referer=BASE+"/"):Promise<string>{const res=await fetch(url,{headers:{...HEADERS,Referer:referer}});if(!res.ok)throw new Error(`GnulaHD HTTP ${res.status}`);return res.text();}

function decodeBase64Ascii(value: string): string | undefined {
 const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
 const input=value.replace(/-/g,"+").replace(/_/g,"/").replace(/[^A-Za-z0-9+/=]/g,"");
 if(!input||input.length%4===1)return undefined;
 let output="";
 let buffer=0,bits=0;
 for(const char of input){
  if(char==="=")break;
  const digit=alphabet.indexOf(char);
  if(digit<0)return undefined;
  buffer=(buffer<<6)|digit;bits+=6;
  if(bits>=8){bits-=8;output+=String.fromCharCode((buffer>>bits)&255);buffer&=(1<<bits)-1;}
 }
 return output;
}


function attribute(tag: string, name: string): string | undefined {
 const escaped=name.replace(/[.*+?^$()|[\]\\]/g,"\\$&");
 const match=new RegExp("\\b"+escaped+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))","i").exec(tag);
 return match?.[1]??match?.[2]??match?.[3];
}
function playerIdentity(html: string): {id:string;token:string;key?:number[]}|undefined {
 const tags=html.match(/<[a-z][^>]*>/gi)??[];
 const candidates=tags.filter(tag=>/\bdata-id\s*=|\bdata-t\s*=/i.test(tag));
 candidates.sort((a,b)=>{
  const score=(tag:string)=>/gnrd-player/i.test(tag)?4:/\bid=["']player["']/i.test(tag)?3:/<button/i.test(tag)?2:/<a/i.test(tag)?1:0;
  return score(b)-score(a);
 });
 const paired=candidates.map(tag=>({id:attribute(tag,"data-id"),token:attribute(tag,"data-t")})).find(item=>item.id&&item.token);
 // Match the original CloudStream extension: player bootstrap globals are
 // authoritative; data-id/data-t on episode cards are only a fallback.
 const id=/_gnrdPid\\s*=\\s*["']?(\\d+)/i.exec(html)?.[1]??paired?.id;
 const token=/_gnrdTok\\s*=\\s*["']([^"']+)["']/i.exec(html)?.[1]??paired?.token;
 if(!id||!token)return undefined;
 const keyMatch=/function\s+gnrdUnpack\s*\(\s*s\s*\)\s*\{[\s\S]{0,500}?k\s*=\s*\[([\d,\s]+)\]/i.exec(html);
 const key=keyMatch?.[1].split(",").map(value=>Number(value.trim())).filter(Number.isFinite);
 return {id,token,key:key?.length?key:undefined};
}
function xorDecodePlayer(encoded: string, suppliedKey?:number[]): {langs?:Array<{label?:string;servers?:Array<{title?:string;src?:string}>}>}|undefined {
 const bytes=decodeBase64Ascii(encoded);
 if(!bytes)return undefined;
 if(!suppliedKey?.length)return undefined;
 const key=suppliedKey;
 let binary="";
 for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes.charCodeAt(i)^key[i%key.length]);
 let decoded="";
 try{decoded=decodeURIComponent(Array.from(binary,char=>"%"+char.charCodeAt(0).toString(16).padStart(2,"0")).join(""));}catch{decoded=binary;}
 try{return JSON.parse(decoded) as {langs?:Array<{label?:string;servers?:Array<{title?:string;src?:string}>}>};}
 catch(error){console.warn("GnulaHD player payload could not be decoded",error);return undefined;}
}

function playerApiUrl(id:string,token:string):string {
 return BASE+"/wp-json/gnrd/v1/player?id="+encodeURIComponent(id)+"&t="+encodeURIComponent(token);
}
function cards(html:string,defaultType?:CloudStreamMediaType):MediaCard[]{
 const out:MediaCard[]=[];
 const seen=new Set<string>();
 // The current Gnula theme no longer uses the old "gnrd-card" class.
 // Its catalogue is a set of /ver/<slug>/ links containing a poster image.
 const anchors=html.match(/<a\b[^>]*href=["'][^"']*\/ver\/[^"']+["'][^>]*>[\s\S]*?<\/a>/gi)??[];
 for(const a of anchors){
  const href=/href=["']([^"']+)["']/i.exec(a)?.[1];
  const img=/<img\b[^>]*>/i.exec(a)?.[0]??"";
  if(!href||!img)continue;
  const url=abs(href);
  if(!url||seen.has(url)||/\/ver\/(?:peliculas|series|anime)\/?(?:\?|$)/i.test(url))continue;
  const titleTag=/<[^>]*class=["'][^"']*(?:title|name)[^"']*["'][^>]*>([\s\S]*?)<\/[a-z0-9]+>/i.exec(a)?.[1];
  const title=text(/title=["']([^"']+)["']/i.exec(a)?.[1]??/alt=["']([^"']+)["']/i.exec(img)?.[1]??titleTag??"");
  if(!title)continue;
  const poster=/data-(?:lazy-src|src|original)=["']([^"']+)["']/i.exec(img)?.[1]??/src=["']([^"']+)["']/i.exec(img)?.[1];
  seen.add(url);
  const lower=(url+" "+a).toLowerCase();
  const inferredType:CloudStreamMediaType=/\/ver\/anime\//i.test(url)||/\banime\b/.test(lower)?"anime":/\/ver\/series\//i.test(url)||/\b(?:series|serie|tvshow|tv-show|temporada|episodio|episode)\b/.test(lower)?"series":"movie";
  const type:CloudStreamMediaType=defaultType??inferredType;
  out.push({id:"gnula:"+url,providerId:"gnulahd",title,posterUrl:abs(poster),type,language:"es"});
 }
 return out;
}
export class GnulaHDProvider implements CloudStreamProvider {
 readonly id="gnulahd"; readonly name="GnulaHD";
 private lastLookupErrors: string[] = [];
 getLastLookupErrors(): string[] { return [...this.lastLookupErrors]; }
 async getHomeRows():Promise<MediaRow[]>{const rows=await Promise.all(ROWS.map(async([id,title,path])=>{try{
  const fallbackType:CloudStreamMediaType=id==="series"?"series":id==="anime"?"anime":"movie";
  return{id:"gnula-"+id,title,items:cards(await get(BASE+path),fallbackType).slice(0,18)};
 }catch(error){console.warn("GnulaHD category failed",id,error);return{id:"gnula-"+id,title,items:[]};}}));return rows.filter(row=>row.items.length);}
 async search(query:string):Promise<MediaCard[]>{
  this.lastLookupErrors=[];
  const term=query.trim();
  if(!term)return[];
  try{
   const data=await get(`${BASE}/wp-json/gnrd/v1/search?q=${encodeURIComponent(term)}`);
   try{
    const json=JSON.parse(data) as {results?:Array<{title?:string,url?:string,img?:string,type?:string}>;data?:Array<{title?:string,url?:string,img?:string,type?:string}>;posts?:Array<{title?:string,url?:string,img?:string,type?:string}>};
    const results=json.results??json.data??json.posts??[];
    const mapped=results.map(item=>({id:"gnula:"+abs(item.url),providerId:this.id,title:text(item.title??""),posterUrl:abs(item.img),type:(/anime/i.test(item.type??"")?"anime":/series|serie|tv|show|temporada|episodio|episode/i.test(item.type??"")?"series":"movie") as CloudStreamMediaType,language:"es"})).filter(item=>item.title&&item.id!=="gnula:undefined");
    if(mapped.length)return mapped;
   }catch{/* The endpoint may return an HTML fragment after a site update. */}
  }catch(error){
   this.lastLookupErrors.push("API de búsqueda: "+(error instanceof Error?error.message:String(error)));
  }
  // The public WordPress search page is a fallback when the site's JSON route changes.
  try{
   const html=await get(BASE+"/?s="+encodeURIComponent(term));
   const results=cards(html);
   if(results.length)return results;
   this.lastLookupErrors.push("La búsqueda web de Gnula no devolvió tarjetas para «"+term+"».");
  }catch(error){
   this.lastLookupErrors.push("Búsqueda web: "+(error instanceof Error?error.message:String(error)));
  }
  return[];
 }

 async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{
  this.lastLookupErrors=[];
  if(!mediaId.startsWith("gnula:"))return[];
  const target=mediaId.slice(6);
  try{
   const html=await get(target);
   const anchors=html.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi)??[];
   const episodes:MediaEpisode[]=[];
   const seen=new Set<string>();
   for(const a of anchors){
    const opening=a.slice(0,a.indexOf(">")+1);
    const classes=attribute(opening,"class")??"";
    const href=attribute(opening,"href");
    if(!href)continue;
    const visible=text(a);
    const num=/([0-9]+)\s*x\s*([0-9]+)/i.exec(visible)??/([0-9]+)x([0-9]+)/i.exec(href);
    const hasIdentity=!!attribute(opening,"data-id")&&!!attribute(opening,"data-t");
    if(!/gnrd-epc|epl-title|epl-num/i.test(classes+" "+a)&&!hasIdentity&&!num)continue;
    const episodeUrl=abs(href)??target;
    const epId=attribute(opening,"data-id");
    const epToken=attribute(opening,"data-t");
    const dataUrl=epId&&epToken
     ? episodeUrl+(episodeUrl.includes("?")?"&":"?")+"id="+encodeURIComponent(epId)+"&t="+encodeURIComponent(epToken)
     : episodeUrl;
    if(seen.has(dataUrl))continue;
    const season=num?Number(num[1]):1;
    const episode=num?Number(num[2]):episodes.length+1;
    const titleTag=/<[^>]*class=["'][^"']*(?:gnrd-epc-title|epl-title)[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(a)?.[1];
    let title=text(titleTag??visible);
    if(!titleTag){
     title=title.replace(/^\s*\d+\s*min\s*/i,"")
      .replace(/\b\d+\s*x\s*\d+\b/i," ")
      .replace(/\b(?:NUEVO|VISTO|VIENDO)\b/gi," ")
      .replace(/\b\d{1,2}\s+[A-Za-zÁÉÍÓÚáéíóú]+\s+\d{4}\b/gi," ")
      .replace(/\s+/g," ").trim();
    }
    if(!title||/^episodio\s*\d+$/i.test(title))title="Episodio "+episode;
    episodes.push({id:dataUrl,title,season,episode});
    seen.add(dataUrl);
   }
   if(!episodes.length)this.lastLookupErrors.push("No se detectaron episodios en la ficha pública de GnulaHD.");
   return episodes.sort((a,b)=>(a.season??1)-(b.season??1)||(a.episode??0)-(b.episode??0));
  }catch(error){
   this.lastLookupErrors.push(error instanceof Error?error.message:String(error));
   console.warn("GnulaHD episode lookup failed",error);
   return[];
  }
 }
 async getPlaybackSources(id:string,episodeId?:string):Promise<PlaybackSource[]>{
  this.lastLookupErrors=[];
  const unwrap=(value:string):string|undefined=>{
   const raw=value.startsWith("gnula:")?value.slice(6):value;
   return /^https:\/\/(?:[^/]+\.)?gnulahd\.nu(?:[/:?#]|$)/i.test(raw)?raw:undefined;
  };
  const target=unwrap(episodeId??"")??unwrap(id);
  if(!target)return[];
  // The CloudStream provider's loadLinks implementation deliberately strips
  // the episode query string before reading the player bootstrap variables.
  // The id/t query on an episode URL is not the player API credential pair.
  const pageUrl=target.split("?")[0].split("#")[0];
  try{
   let identity:{id:string;token:string;key?:number[]}|undefined;
   const html=await get(pageUrl);
   const sources=new Map<string,PlaybackSource>();
   for(const url of findPublishedMediaUrls(html,target)){
    const hls=/\.m3u8(?:$|[?#])/i.test(url);
    sources.set(url,{id:"gnula-direct-"+sources.size,label:"GnulaHD · "+(hls?"HLS directo":"MP4 directo"),url,mimeType:hls?"application/vnd.apple.mpegurl":"video/mp4",headers:{Referer:pageUrl}});
   }
   // Some current templates expose a public embed iframe but no longer put the
   // legacy data-id/data-t pair in the initial HTML. Resolve only openly published
   // MP4/HLS links from those embeds; protected or DRM players remain unsupported.
   const iframeTags=html.match(/<iframe\b[^>]*>/gi)??[];
   for(const tag of iframeTags){
    const raw=attribute(tag,"src")??attribute(tag,"data-src");
    if(!raw)continue;
    let embed=raw.replace(/&amp;/g,"&").trim();
    if(embed.startsWith("//"))embed="https:"+embed;
    const embedUrl=abs(embed);
    if(!embedUrl||!/^https:\/\//i.test(embedUrl))continue;
    try{
     const resolved=await resolvePublicMediaEmbed(embedUrl,pageUrl);
     for(const item of resolved){
      if(sources.has(item.url))continue;
      const hls=/\.m3u8(?:$|[?#])/i.test(item.url);
      sources.set(item.url,{id:"gnula-embed-"+sources.size,label:"GnulaHD · Embed público · "+(hls?"HLS":"MP4"),url:item.url,mimeType:hls?"application/vnd.apple.mpegurl":"video/mp4",headers:item.headers});
     }
    }catch(error){
     this.lastLookupErrors.push("Embed público "+embedUrl+": "+(error instanceof Error?error.message:String(error)));
    }
   }
   identity=playerIdentity(html);
   if(!identity){const detail="La ficha no contiene _gnrdPid/_gnrdTok ni identidad pública del reproductor.";this.lastLookupErrors.push(detail);console.warn("GnulaHD",detail,target);return [...sources.values()];}
   if(!identity.key?.length){this.lastLookupErrors.push("La ficha no publicó la clave gnrdUnpack necesaria para leer los servidores.");return [...sources.values()];}
   const response=await fetch(playerApiUrl(identity.id,identity.token),{
    headers:{...HEADERS,Accept:"application/json, text/plain, */*",Referer:pageUrl,"X-Requested-With":"gnrd"}
   });
   if(!response.ok)throw new Error("GnulaHD player API HTTP "+response.status);
   const payload=await response.json() as {p?:string};
   if(!payload.p){this.lastLookupErrors.push("La API del reproductor respondió sin el campo p.");return [...sources.values()];}
   const player=xorDecodePlayer(payload.p,identity.key);
   if(!player){this.lastLookupErrors.push("No se pudo decodificar el payload p del reproductor.");return [...sources.values()];}
   if(!player.langs?.length){this.lastLookupErrors.push("El reproductor no devolvió servidores por idioma.");return [...sources.values()];}
   for(const lang of player.langs){
    const language=text(lang.label??"Audio");
    for(const server of lang.servers??[]){
     let embed=(server.src??"").replace(/\\\//g,"/").trim();
     if(embed.startsWith("//"))embed="https:"+embed;
     if(!/^https:\/\//i.test(embed)||/aviso\.mp4(?:$|[?#])/i.test(embed))continue;
     const serverName=text(server.title??"Servidor");
     if(/\.(?:mp4|m3u8)(?:$|[?#])/i.test(embed)){
      if(!sources.has(embed)){
       const hls=/\.m3u8(?:$|[?#])/i.test(embed);
       sources.set(embed,{id:"gnula-"+sources.size,label:"GnulaHD · "+language+" · "+serverName,url:embed,mimeType:hls?"application/vnd.apple.mpegurl":"video/mp4",headers:{Referer:target}});
      }
      continue;
     }
     try{
      const resolved=await resolvePublicMediaEmbed(embed,target);
      if(!resolved.length)this.lastLookupErrors.push("Servidor "+serverName+": no se pudo resolver el embed público "+embed+".");
      for(const item of resolved){
       if(sources.has(item.url))continue;
       const hls=/\.m3u8(?:$|[?#])/i.test(item.url);
       sources.set(item.url,{id:"gnula-"+sources.size,label:"GnulaHD · "+language+" · "+serverName,url:item.url,mimeType:hls?"application/vnd.apple.mpegurl":"video/mp4",headers:item.headers});
      }
     }catch(error){this.lastLookupErrors.push("Servidor "+serverName+": "+(error instanceof Error?error.message:String(error)));console.warn("GnulaHD public server resolution failed",serverName,embed,error);}
    }
   }
   return [...sources.values()];
  }catch(error){const detail=error instanceof Error?error.message:String(error);this.lastLookupErrors.push(detail);console.warn("GnulaHD source lookup failed",error);return[];}
 }


}
