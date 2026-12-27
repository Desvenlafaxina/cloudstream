import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { CloudStreamMediaType, MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
import { findPublishedMediaUrls } from "./published-media-urls";
import { resolvePublicMp4Upload } from "./animeav-provider";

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

function cards(html:string):MediaCard[]{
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
  const type:CloudStreamMediaType=/\/ver\/anime\//i.test(url)||/\banime\b/.test(lower)?"anime":/\/ver\/series\//i.test(url)||/\bserie\b/.test(lower)?"series":"movie";
  out.push({id:"gnula:"+url,providerId:"gnulahd",title,posterUrl:abs(poster),type,language:"es"});
 }
 return out;
}
export class GnulaHDProvider implements CloudStreamProvider {
 readonly id="gnulahd"; readonly name="GnulaHD";
 async getHomeRows():Promise<MediaRow[]>{const rows=await Promise.all(ROWS.map(async([id,title,path])=>{try{return{id:"gnula-"+id,title,items:cards(await get(BASE+path)).slice(0,18)};}catch(error){console.warn("GnulaHD category failed",id,error);return{id:"gnula-"+id,title,items:[]};}}));return rows.filter(row=>row.items.length);}
 async search(query:string):Promise<MediaCard[]>{const data=await get(`${BASE}/wp-json/gnrd/v1/search?q=${encodeURIComponent(query)}`);const json=JSON.parse(data) as {results?:Array<{title?:string,url?:string,img?:string,type?:string}>};return(json.results??[]).map(item=>({id:"gnula:"+item.url,providerId:this.id,title:text(item.title??""),posterUrl:abs(item.img),type:(/serie/i.test(item.type??"")?"series":/anime/i.test(item.type??"")?"anime":"movie") as CloudStreamMediaType,language:"es"})).filter(item=>item.title&&item.id!=="gnula:undefined");}
 async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{
  if(!mediaId.startsWith("gnula:"))return[];
  const html=await get(mediaId.slice(6));
  const links=html.match(/<a\b[^>]*class=["'][^"']*gnrd-epc[^"']*["'][^>]*>[\s\S]*?<\/a>/gi)??[];
  return links.map((a,i)=>{
   const href=/href=["']([^"']+)["']/i.exec(a)?.[1];
   const episodeUrl=abs(href)??mediaId;
   const title=text(/<[^>]*class=["'][^"']*gnrd-epc-title[^"']*["'][^>]*>([\s\S]*?)<\//i.exec(a)?.[1]??"Episodio "+(i+1));
   return{id:episodeUrl,title,season:1,episode:i+1};
  });
 }
 async getPlaybackSources(id:string,episodeId?:string):Promise<PlaybackSource[]>{
  // Resolve only public media links explicitly exposed by the title/episode page.
  const unwrap=(value:string):string|undefined=>{
   const raw=value.startsWith("gnula:")?value.slice(6):value;
   return /^https:\/\/(?:[^/]+\.)?gnulahd\.nu(?:[/:?#]|$)/i.test(raw)?raw:undefined;
  };
  const target=unwrap(episodeId??"")??unwrap(id);
  if(!target)return[];
  try{
   const html=await get(target);
   const urls=new Map<string,PlaybackSource>();
   for(const url of findPublishedMediaUrls(html,target)){
    urls.set(url,{id:"gnula-direct-"+urls.size,label:"GnulaHD · "+(/\.m3u8(?:$|[?#])/i.test(url)?"HLS directo":"MP4 directo"),url,mimeType:/\.m3u8(?:$|[?#])/i.test(url)?"application/vnd.apple.mpegurl":"video/mp4",headers:{Referer:target}});
   }
   // The current site nests its player inside wrappers; the previous first-closing-div
   // expression could truncate the container before its iframe.
   const iframeTags=html.match(/<iframe\b[^>]*>/gi)??[];
   const languageVars:[string,string][]=[["videosOriginal","VO"],["videosLatino","Lat"],["videosCastellano","Cas"],["videosSubtitulado","Sub"]];
   for(const iframeTag of iframeTags.slice(0,8)){
    const embedRaw=/(?:src|data-src|data-lazy-src)=["']([^"']+)["']/i.exec(iframeTag)?.[1]?.replace(/&amp;/g,"&");
    const embedUrl=abs(embedRaw);
    if(!embedUrl||!/^https:\/\//i.test(embedUrl)||/^https:\/\/(?:www\.)?gnulahd\.nu(?:[/:?#]|$)/i.test(embedUrl))continue;
    try{
     const embedHtml=await get(embedUrl,target);
     const scripts=embedHtml.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi)??[];
     for(const [variable,language] of languageVars){
      const script=scripts.map(tag=>tag.replace(/^<script\b[^>]*>/i,"").replace(/<\/script>$/i,"")).find(body=>body.includes("var "+variable))??"";
      const array=new RegExp("var "+variable+"\\s*=\\s*(\\[[\\s\\S]*?\\]);").exec(script)?.[1]??"";
      for(const match of array.matchAll(/\?id=([^"&]+)/g)){
       const decoded=decodeBase64Ascii(match[1]);
       if(!decoded||!/^https:\/\//i.test(decoded))continue;
       if(/mp4upload\.com\//i.test(decoded)){
        try{const direct=await resolvePublicMp4Upload(decoded,embedUrl);if(direct&&!urls.has(direct))urls.set(direct,{id:"gnula-"+language+"-mp4-"+urls.size,label:"GnulaHD · "+language+" · MP4",url:direct,mimeType:"video/mp4",headers:{Referer:decoded}});}catch(error){console.warn("GnulaHD public MP4 embed failed",error);}
       }else if(/\.(?:mp4|m3u8)(?:$|[?#])/i.test(decoded)&&!urls.has(decoded)){
        const hls=/\.m3u8(?:$|[?#])/i.test(decoded);
        urls.set(decoded,{id:"gnula-"+language+"-"+urls.size,label:"GnulaHD · "+language+" · "+(hls?"HLS":"MP4"),url:decoded,mimeType:hls?"application/vnd.apple.mpegurl":"video/mp4",headers:{Referer:embedUrl}});
       }
      }
     }
    }catch(error){console.warn("GnulaHD iframe inspection failed",embedUrl,error);}
   }
   return[...urls.values()];
  }catch(error){console.warn("GnulaHD source lookup failed",error);return[];}
 }
}
