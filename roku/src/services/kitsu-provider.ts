import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
interface Anime{id:string;attributes?:{canonicalTitle?:string;synopsis?:string;startDate?:string;averageRating?:string;posterImage?:{small?:string;medium?:string};coverImage?:{small?:string;large?:string};subtype?:string}}
interface Episode{id:string;attributes?:{canonicalTitle?:string;number?:number;seasonNumber?:number;length?:number;thumbnail?:{original?:string}}}
interface Collection<T>{data?:T[]}
function card(x:Anime):MediaCard{const a=x.attributes||{};return{id:`kitsu-${x.id}`,title:a.canonicalTitle||"Anime sin título",overview:a.synopsis,posterUrl:a.posterImage?.medium||a.posterImage?.small,backdropUrl:a.coverImage?.large||a.coverImage?.small,year:a.startDate?Number(a.startDate.slice(0,4)):undefined,rating:a.averageRating?(Number(a.averageRating)/10).toFixed(1):undefined,type:"anime",language:"ja",genres:a.subtype?[a.subtype]:[],providerId:"kitsu"}}
async function json<T>(url:string):Promise<T>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(url,{headers:{Accept:"application/vnd.api+json"},signal:controller.signal});if(!r.ok)throw new Error(`Kitsu HTTP ${r.status}`);return await r.json() as T}catch(e){if(controller.signal.aborted)throw new Error("Kitsu agotó el límite de 10 segundos.");throw e}finally{clearTimeout(timer)}}
export class KitsuProvider implements CloudStreamProvider{
readonly id="kitsu";readonly name="Kitsu · Anime";private api="https://kitsu.io/api/edge";
async getHomeRows():Promise<MediaRow[]>{const r=await json<Collection<Anime>>(`${this.api}/anime?page%5Blimit%5D=20&sort=-userCount`);return[{id:"kitsu-popular",title:"Anime populares",items:(r.data||[]).slice(0,20).map(card)}]}
async search(q:string):Promise<MediaCard[]>{const r=await json<Collection<Anime>>(`${this.api}/anime?filter%5Btext%5D=${encodeURIComponent(q)}&page%5Blimit%5D=20&sort=-userCount`);return(r.data||[]).slice(0,20).map(card)}
async getEpisodes(mediaId:string):Promise<MediaEpisode[]>{const id=mediaId.replace(/^kitsu-/,"");if(!/^\d+$/.test(id))return[];const r=await json<Collection<Episode>>(`${this.api}/anime/${id}/episodes?page%5Blimit%5D=20&sort=number`);return(r.data||[]).slice(0,20).map(e=>({id:e.id,title:e.attributes?.canonicalTitle||`Episodio ${e.attributes?.number??""}`,season:e.attributes?.seasonNumber,episode:e.attributes?.number,thumbnailUrl:e.attributes?.thumbnail?.original,durationMs:e.attributes?.length?e.attributes.length*60000:undefined}))}
async getPlaybackSources(_id:string,_episode?:string):Promise<PlaybackSource[]>{return[]}
}
