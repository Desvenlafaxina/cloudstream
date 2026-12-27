import type { CloudStreamProvider, MediaRow } from "../domain/provider";
import type { MediaCard, MediaEpisode, PlaybackSource } from "../domain/media";

const entries: Array<MediaCard & { source: PlaybackSource }> = [
  {
    id: "blender-big-buck-bunny", title: "Big Buck Bunny", year: 2008, type: "movie",
    providerId: "open-media", overview: "Cortometraje abierto de Blender Foundation. Licencia Creative Commons BY 3.0.",
    source: { id: "bbb-720", label: "720p MP4 · Blender Foundation", url: "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4", mimeType: "video/mp4" },
  },
  {
    id: "blender-sintel", title: "Sintel", year: 2010, type: "movie",
    providerId: "open-media", overview: "Película abierta de Blender Foundation. Licencia Creative Commons BY 3.0.",
    source: { id: "sintel-720", label: "720p MP4 · Blender Foundation", url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4", mimeType: "video/mp4" },
  },
  {
    id: "blender-tears-of-steel", title: "Tears of Steel", year: 2012, type: "movie",
    providerId: "open-media", overview: "Película abierta de Blender Foundation. Licencia Creative Commons BY 3.0.",
    source: { id: "tos-720", label: "720p MP4 · Blender Foundation", url: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4", mimeType: "video/mp4" },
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
  readonly name = "Blender Open Movies · NASA";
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
      .replace(/[\\u0300-\\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
    const wanted = normalize(title);
    const match = entries.find(entry => normalize(entry.title) === wanted && (!year || !entry.year || entry.year === year));
    return match ? [match.source] : [];
  }
  async getPlaybackSources(mediaId: string): Promise<PlaybackSource[]> {
    const item = entries.find(entry => entry.id === mediaId);
    return item ? [item.source] : [];
  }
}
