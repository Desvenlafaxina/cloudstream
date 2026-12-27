import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

const BASE="https://flixlatam.com";
const HEADERS={Accept:"text/html,application/xhtml+xml,*/*","User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"};
const ROWS=[["movies","Películas","/peliculas"],["popular-movies","Películas populares","/peliculas/populares"],["series","Series","/series"],["anime","Anime","/animes"],["popular-series","Series populares","/series/populares"]];
function abs(value?:string):string|undefined{if(!value)return;return /^https?:/i.test(value)?value:BASE+(value.startsWith("/")?value:"/"+value);}
function clean(value:string):string{return value.replace(/<[^>]+>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#039;|&apos;/g,"'").replace(/\s+/g," ").trim();}
async function get(url:string):Promise<string>{const res=await fetch(url,{headers:HEADERS});if(!res.ok)throw new Error(`FlixLatam HTTP ${res.status}`);return res.text();}
function cards(html:string):MediaCard[]{const out:MediaCard[]=[];const seen=new Set<string>();const articles=html.match(/<article\b[^>]*class=["'][^"']*item[^"']*["'][^>]*>[\s\S]*?<\/article>/gi)??[];for(const a of articles){const href=/<a\b[^>]*href=["']([^"']+)["']/i.exec(a)?.[1];const title=/<h[1-3]\b[^>]*>[\s\S]*?<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(a)?.[1]??/<img\b[^>]*alt=["']([^"']+)["']/i.exec(a)?.[1];const img=/<img\b[^>]*>/i.exec(a)?.[0]??"";const poster=/src=["']([^"']+)["']/i.exec(img)?.[1]??/data-src=["']([^"']+)["']/i.exec(img)?.[1];const url=abs(href);if(!url||!title||seen.has(url))continue;seen.add(url);out.push({id:"flixlatam:"+url,providerId:"flixlatam",title:clean(title),posterUrl:abs(poster),type:/\/anime\//i.test(url)?"anime":/\/serie\//i.test(url)||/\/series\//i.test(url)?"series":"movie",language:"es"});}return out;}
export class FlixLatamProvider implements CloudStreamProvider{
 readonly id="flixlatam";readonly name="FlixLatam";
 async getHomeRows():Promise<MediaRow[]>{const rows=await Promise.all(ROWS.map(async([id,title,path])=>{try{return{id:"flix-"+id,title,items:cards(await get(BASE+path)).slice(0,18)};}catch(error){console.warn("FlixLatam category failed",id,error);return{id:"flix-"+id,title,items:[]};}}));return rows.filter(row=>row.items.length);}
 async search(query:string):Promise<MediaCard[]>{return cards(await get(`${BASE}/search?s=${encodeURIComponent(query)}`)).slice(0,30);}
 async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{if(!mediaId.startsWith("flixlatam:"))return[];const html=await get(mediaId.slice(10));const items=html.match(/<li\b[^>]*>[\s\S]*?<\/li>/gi)??[];return items.filter(item=>/episodiotitle/i.test(item)).map((item,i)=>({id:"flixlatam:"+(/href=["']([^"']+)["']/i.exec(item)?.[1]??mediaId),title:clean(/<a\b[^>]*>([\s\S]*?)<\/a>/i.exec(item)?.[1]??"Episodio "+(i+1)),season:1,episode:i+1}));}
 async getPlaybackSources(_id:string,_episode?:string):Promise<PlaybackSource[]>{return[];}
}