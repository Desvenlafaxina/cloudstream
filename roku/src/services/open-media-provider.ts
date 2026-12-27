import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

const entries: Array<MediaCard & { source: PlaybackSource }> = [
  {
    id: "prueba-google-mp4", title: "Prueba de vídeo", year: 2008, type: "movie",
    providerId: "open-media", overview: "Archivo MP4 público de demostración para aislar la reproducción nativa de Roku.",
    source: { id: "google-sample-short", label: "Prueba corta · MP4 H.264 (fuente verificada)", url: "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4", mimeType: "video/mp4" },
  },
  {
    id: "prueba-hls-mux", title: "Prueba HLS · Mux", year: 2026, type: "other",
    providerId: "open-media", overview: "Flujo HLS público de prueba para comprobar reproducción adaptativa en Roku.",
    source: { id: "mux-hls-test", label: "HLS · Mux test stream", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", mimeType: "application/x-mpegurl" },
  },
  {
    id: "blender-big-buck-bunny", title: "Big Buck Bunny", year: 2008, type: "movie",
    providerId: "open-media", overview: "Cortometraje abierto de Blender Foundation. Licencia Creative Commons BY 3.0.",
    source: { id: "bbb-720", label: "720p MP4 · Internet Archive", url: "https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4", mimeType: "video/mp4" },
  },
  {
    id: "blender-sintel", title: "Sintel", year: 2010, type: "movie",
    providerId: "open-media", overview: "Película abierta de Blender Foundation. Archivo MKV; la compatibilidad depende de los códecs de sus pistas.",
    source: { id: "sintel-1080-mkv", label: "1080p MKV · Blender Foundation", url: "https://download.blender.org/durian/movies/Sintel.2010.1080p.mkv", mimeType: "video/x-matroska" },
  },
  {
    id: "blender-tears-of-steel", title: "Tears of Steel", year: 2012, type: "movie",
    providerId: "open-media", overview: "Película abierta de Blender Foundation. Archivo MOV; Roku lo trata mediante el formato MP4.",
    source: { id: "tos-720", label: "720p MOV · Blender Foundation", url: "https://download.blender.org/demo/movies/ToS/tears_of_steel_720p.mov", mimeType: "video/mp4" },
  },
  {
    id: "nasa-europa-plumes", title: "Europa Plumes", year: 2020, type: "other",
    providerId: "open-media", posterUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Europa_thumb.jpg",
    overview: "Visualización de NASA Scientific Visualization Studio. Crédito: NASA/GSFC.",
    source: { id: "nasa-europa", label: "MP4 1080p · NASA", url: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Europa_13692.mp4", mimeType: "video/mp4" },
  },
  {
    id: "nasa-titan", title: "Earthlike Titan", year: 2020, type: "other",
    providerId: "open-media", posterUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Titan_thumb.jpg",
    overview: "Visualización de NASA Scientific Visualization Studio. Crédito: NASA/GSFC.",
    source: { id: "nasa-titan", label: "MP4 1080p · NASA", url: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Titan_13692.mp4", mimeType: "video/mp4" },
  },
  {
    id: "nasa-enceladus", title: "Surprising Enceladus", year: 2020, type: "other",
    providerId: "open-media", posterUrl: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Enceladus_thumb.jpg",
    overview: "Visualización de NASA Scientific Visualization Studio. Crédito: NASA/GSFC.",
    source: { id: "nasa-enceladus", label: "MP4 1080p · NASA", url: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a010000/a013600/a013692/Enceladus_13692.mp4", mimeType: "video/mp4" },
  },
];

export class OpenMediaProvider implements CloudStreamProvider {
  readonly id = "open-media";
  readonly name = "Open Media · Blender / NASA";
  async getHomeRows(): Promise<MediaRow[]> {
    return [{ id: "open-media-row", title: "Películas y vídeos gratuitos · Blender / NASA", items: entries.map(({ source: _source, ...item }) => item) }];
  }
  async search(query: string): Promise<MediaCard[]> {
    const q = query.toLowerCase().trim();
    return entries.filter(item => item.title.toLowerCase().includes(q)).map(({ source: _source, ...item }) => item);
  }
  async getEpisodes(_id: string): Promise<MediaEpisode[]> { return []; }
  async findSourcesForTitle(title: string, year?: number): Promise<PlaybackSource[]> {
    const normalize = (value: string) => value.toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const wanted = normalize(title);
    const match = entries.find(entry => normalize(entry.title) === wanted && (!year || !entry.year || entry.year === year));
    return match ? [match.source] : [];
  }
  async getPlaybackSources(mediaId: string): Promise<PlaybackSource[]> {
    const item = entries.find(entry => entry.id === mediaId);
    return item ? [item.source] : [];
  }
}
