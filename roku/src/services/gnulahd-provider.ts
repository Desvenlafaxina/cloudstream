import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { CloudStreamMediaType, MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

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
async function get(url:string):Promise<string>{const res=await fetch(url,{headers:HEADERS});if(!res.ok)throw new Error(`GnulaHD HTTP ${res.status}`);return res.text();}
function cards(html:string):MediaCard[]{const out:MediaCard[]=[];const seen=new Set<string>();const anchors=html.match(/<a\b[^>]*class=["'][^"']*gnrd-card[^"']*["'][^>]*>[\s\S]*?<\/a>/gi)??[];for(const a of anchors){const href=/href=["']([^"']+)["']/i.exec(a)?.[1];const title=/title=["']([^"']+)["']/i.exec(a)?.[1]??/<img\b[^>]*alt=["']([^"']+)["']/i.exec(a)?.[1];const img=/<img\b[^>]*>/i.exec(a)?.[0]??"";const poster=/data-lazy-src=["']([^"']+)["']/i.exec(img)?.[1]??/src=["']([^"']+)["']/i.exec(img)?.[1];const url=abs(href);if(!url||!title||seen.has(url))continue;seen.add(url);out.push({id:"gnula:"+url,providerId:"gnulahd",title:text(title),posterUrl:abs(poster),type:/anime/i.test(a)?"anime":/serie/i.test(url)?"series":"movie",language:"es"});}return out;}
export class GnulaHDProvider implements CloudStreamProvider {
 readonly id="gnulahd"; readonly name="GnulaHD";
 async getHomeRows():Promise<MediaRow[]>{const rows=await Promise.all(ROWS.map(async([id,title,path])=>{try{return{id:"gnula-"+id,title,items:cards(await get(BASE+path)).slice(0,18)};}catch(error){console.warn("GnulaHD category failed",id,error);return{id:"gnula-"+id,title,items:[]};}}));return rows.filter(row=>row.items.length);}
 async search(query:string):Promise<MediaCard[]>{const data=await get(`${BASE}/wp-json/gnrd/v1/search?q=${encodeURIComponent(query)}`);const json=JSON.parse(data) as {results?:Array<{title?:string,url?:string,img?:string,type?:string}>};return (json.results??[]).map(item=>({id:"gnula:"+item.url,providerId:this.id,title:text(item.title??""),posterUrl:abs(item.img),type:(/serie/i.test(item.type??"")?"series":/anime/i.test(item.type??"")?"anime":"movie") as CloudStreamMediaType,language:"es"})).filter(item=>item.title&&item.id!=="gnula:undefined");}
 async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{if(!mediaId.startsWith("gnula:"))return[];const html=await get(mediaId.slice(6));const links=html.match(/<a\b[^>]*class=["'][^"']*gnrd-epc[^"']*["'][^>]*>[\s\S]*?<\/a>/gi)??[];return links.map((a,i)=>({id:"gnula:"+(/href=["']([^"']+)["']/i.exec(a)?.[1]??mediaId),title:text(/<[^>]*class=["'][^"']*gnrd-epc-title[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(a)?.[1]??"Episodio "+(i+1)),season:1,episode:i+1}));}
 async getPlaybackSources(id:string,episodeId?:string):Promise<PlaybackSource[]>{
  // Read only native <video>/<source> URLs published in the page markup.
  // Do not decode player tokens, invoke protected player endpoints, or scrape iframes.
  const unwrap=(value:string):string|undefined=>{
   const raw=value.startsWith("gnula:")?value.slice(6):value;
   return /^https:\/\/(?:[^/]+\.)?gnulahd\.nu(?:[/:?#]|$)/i.test(raw)?raw:undefined;
  };
  const target=unwrap(episodeId??"")??unwrap(id);
  if(!target)return[];
  try{
   const html=await get(target);
   const blocks=html.match(/<video\b[^>]*>[\s\S]*?<\/video>/gi)??[];
   const candidates:string[]=[];
   for(const block of blocks){
    const opening=/^<video\b[^>]*>/i.exec(block)?.[0]??"";
    const own=/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(opening);
    const ownSrc=own?.[1]??own?.[2]??own?.[3];if(ownSrc)candidates.push(ownSrc);
    for(const match of block.matchAll(/<source\b[^>]*>/gi)){
     const src=/\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(match[0]);
     const value=src?.[1]??src?.[2]??src?.[3];if(value)candidates.push(value);
    }
   }
   const origin=/^(https:\/\/[^/]+)/i.exec(target)?.[1]??BASE;
   const urls=[...new Set(candidates.map(value=>/^https:\/\//i.test(value)?value:value.startsWith("//")?"https:"+value:value.startsWith("/")?origin+value:undefined).filter((value):value is string=>!!value))]
    .filter(url=>/^https:\/\//i.test(url)&&/\.(m3u8|mp4)(?:$|[?#])/i.test(url));
   return urls.map((url,index)=>({id:"gnula-direct-"+index,label:"GnulaHD · "+(/\.m3u8(?:$|[?#])/i.test(url)?"HLS directo":"MP4 directo"),url,mimeType:/\.m3u8(?:$|[?#])/i.test(url)?"application/vnd.apple.mpegurl":"video/mp4",headers:{Referer:target}}));
  }catch(error){console.warn("GnulaHD direct source lookup failed",error);return[];}
 }
}