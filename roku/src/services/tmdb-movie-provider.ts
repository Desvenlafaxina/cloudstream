import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";
interface Movie{id:number;title?:string;overview?:string;release_date?:string;poster_path?:string|null;backdrop_path?:string|null;vote_average?:number;genre_ids?:number[]}
interface Response{results?:Movie[]}
const genres:Record<number,string>={28:"Acción",12:"Aventura",16:"Animación",18:"Drama",27:"Terror",35:"Comedia",53:"Suspenso",878:"Ciencia ficción",10749:"Romance"};
function card(m:Movie):MediaCard{return{id:`tmdb-${m.id}`,title:m.title||"Película sin título",overview:m.overview,posterUrl:m.poster_path?`https://image.tmdb.org/t/p/w500${m.poster_path}`:undefined,backdropUrl:m.backdrop_path?`https://image.tmdb.org/t/p/w1280${m.backdrop_path}`:undefined,year:m.release_date?Number(m.release_date.slice(0,4)):undefined,rating:m.vote_average!=null?m.vote_average.toFixed(1):undefined,type:"movie",language:"es",genres:(m.genre_ids||[]).map(id=>genres[id]).filter(Boolean),providerId:"tmdb-movies"}}
async function json<T>(url:string):Promise<T>{const r=await fetch(url,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error(`TMDB HTTP ${r.status}`);return await r.json() as T}
export class TmdbMovieProvider implements CloudStreamProvider{
readonly id="tmdb-movies";readonly name="TMDB · Películas";
constructor(private key:string){if(!key.trim())throw new Error("Falta la clave API de TMDB")}
private async request(path:string):Promise<MediaCard[]>{const r=await json<Response>(`https://api.themoviedb.org/3/${path}${path.includes("?")?"&":"?"}api_key=${encodeURIComponent(this.key)}&language=es-ES`);return(r.results||[]).map(card)}
async getHomeRows():Promise<MediaRow[]>{const [trending,popular]=await Promise.all([this.request("trending/movie/week"),this.request("movie/popular")]);return[{id:"tmdb-trending",title:"Películas en tendencia",items:trending},{id:"tmdb-popular",title:"Películas populares",items:popular}]}
async search(q:string):Promise<MediaCard[]>{return this.request(`search/movie?query=${encodeURIComponent(q)}`)}
async getEpisodes(_id:string):Promise<MediaEpisode[]>{return[]}
async getPlaybackSources(_id:string,_episode?:string):Promise<PlaybackSource[]>{return[]}
}