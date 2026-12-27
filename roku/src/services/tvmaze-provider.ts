import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
interface Show { id:number; name?:string; summary?:string|null; premiered?:string|null; image?:{medium?:string;original?:string}|null; rating?:{average?:number|null}; language?:string|null; genres?:string[] }
interface Episode { id:number; name?:string; season?:number; number?:number; image?:{medium?:string}|null; runtime?:number|null }
function card(s:Show):MediaCard{return{id:`tvmaze-${s.id}`,title:s.name||"Serie sin título",overview:s.summary?.replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim()||undefined,posterUrl:s.image?.medium,backdropUrl:s.image?.original,year:s.premiered?Number(s.premiered.slice(0,4)):undefined,rating:s.rating?.average!=null?String(s.rating.average):undefined,type:"series",language:s.language||undefined,genres:s.genres||[],providerId:"tvmaze"}}
async function json<T>(url:string):Promise<T>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(url,{headers:{Accept:"application/json"},signal:controller.signal});if(!r.ok)throw new Error(`TVmaze HTTP ${r.status}`);return await r.json() as T}catch(e){if(controller.signal.aborted)throw new Error("TVmaze agotó el límite de 10 segundos.");throw e}finally{clearTimeout(timer)}}
export class TvMazeProvider implements CloudStreamProvider{
readonly id="tvmaze";readonly name="TVmaze · Series";private api="https://api.tvmaze.com";
async getHomeRows():Promise<MediaRow[]>{const shows=await json<Show[]>(`${this.api}/shows?page=0`);return[{id:"tvmaze-series",title:"Series populares",items:shows.slice(0,20).map(card)}]}
async search(q:string):Promise<MediaCard[]>{const r=await json<Array<{show:Show}>>(`${this.api}/search/shows?q=${encodeURIComponent(q)}`);return r.slice(0,20).map(x=>card(x.show))}
async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{const id=mediaId.replace(/^tvmaze-/,"");if(!/^\d+$/.test(id))return[];const es=await json<Episode[]>(`${this.api}/shows/${id}/episodes`);return es.slice(0,20).map(e=>({id:String(e.id),title:`T${e.season??1} · E${e.number??"?"} · ${e.name||"Episodio"}`,season:e.season,episode:e.number,thumbnailUrl:e.image?.medium,durationMs:e.runtime?e.runtime*60000:undefined}))}
async getPlaybackSources(_id:string,_episode?:string):Promise<PlaybackSource[]>{return[]}
}
