import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
interface Movie{id:number;title?:string;name?:string;overview?:string;release_date?:string;first_air_date?:string;poster_path?:string|null;backdrop_path?:string|null;vote_average?:number;genre_ids?:number[]}
interface Response{results?:Movie[]}
const genres:Record<number,string>={28:"Acción",12:"Aventura",16:"Animación",18:"Drama",27:"Terror",35:"Comedia",53:"Suspenso",878:"Ciencia ficción",10749:"Romance"};
async function json<T>(url:string):Promise<T>{const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),10000);try{const r=await fetch(url,{headers:{Accept:"application/json"},signal:controller.signal});if(!r.ok)throw new Error(`TMDB HTTP ${r.status}`);return await r.json() as T}catch(e){if(controller.signal.aborted)throw new Error("TMDB agotó el límite de 10 segundos.");throw e}finally{clearTimeout(timer)}}
function card(m:Movie,type:"movie"|"series",providerId:string):MediaCard{return{id:`tmdb-${type}-${m.id}`,title:m.title||m.name||"Título sin nombre",overview:m.overview,posterUrl:m.poster_path?`https://image.tmdb.org/t/p/w500${m.poster_path}`:undefined,backdropUrl:m.backdrop_path?`https://image.tmdb.org/t/p/w1280${m.backdrop_path}`:undefined,year:(m.release_date||m.first_air_date)?Number((m.release_date||m.first_air_date)!.slice(0,4)):undefined,rating:m.vote_average!=null?m.vote_average.toFixed(1):undefined,type,language:"es",genres:(m.genre_ids||[]).map(id=>genres[id]).filter(Boolean),providerId}}
abstract class TmdbBase implements CloudStreamProvider{
abstract readonly id:string;abstract readonly name:string;abstract readonly type:"movie"|"series";abstract readonly mediaPath:string;
constructor(protected key:string){if(!key.trim())throw new Error("Falta la clave API de TMDB")}
protected async request(path:string):Promise<MediaCard[]>{const r=await json<Response>(`https://api.themoviedb.org/3/${path}${path.includes("?")?"&":"?"}api_key=${encodeURIComponent(this.key)}&language=es-ES`);return(r.results||[]).slice(0,20).map(item=>card(item,this.type,this.id))}
async getHomeRows():Promise<MediaRow[]>{const items=await this.request(`trending/${this.mediaPath}/week`);return[{id:`tmdb-${this.mediaPath}-trending`,title:this.type==="movie"?"Películas en tendencia":"Series en tendencia",items}]}
async search(q:string):Promise<MediaCard[]>{return this.request(`search/${this.mediaPath}?query=${encodeURIComponent(q)}`)}
async getEpisodes(_id:string):Promise<MediaEpisode[]>{return[]}
async getPlaybackSources(_id:string,_episode?:string):Promise<PlaybackSource[]>{return[]}
}
export class TmdbMovieProvider extends TmdbBase{readonly id="tmdb-movies";readonly name="TMDB · Películas";readonly type="movie" as const;readonly mediaPath="movie"}
export class TmdbSeriesProvider extends TmdbBase{readonly id="tmdb-series";readonly name="TMDB · Series";readonly type="series" as const;readonly mediaPath="tv"}
