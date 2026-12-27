import { VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal } from "@roku-sdk/solid";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

export interface PlayerScreenProps {
  source: PlaybackSource;
  title: string;
  onState?: (state: string) => void;
  onError?: (message: string) => void;
  onPosition?: (seconds: number) => void;
  onDuration?: (seconds: number) => void;
}

function languageCode(language?: string): string {
  const normalized = language?.toLowerCase();
  const codes: Record<string, string> = {
    es: "spa", spa: "spa", en: "eng", eng: "eng", pt: "por", por: "por",
    fr: "fra", fre: "fra", de: "deu", ger: "deu", it: "ita", ita: "ita",
    ja: "jpn", jpn: "jpn", ko: "kor", kor: "kor", zh: "zho", chi: "zho",
  };
  return normalized ? codes[normalized] ?? normalized : "und";
}

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    : `${minutes}:${String(secs).padStart(2, "0")}`;
}

/**
 * Roku Video node with native trick-play/caption/audio UI plus a remote-friendly
 * action strip. The native * menu remains responsible for system audio/caption
 * track selection; seek actions use the documented VideoRef API.
 */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group>
        <rectangle color="0x101014FF" width={1920} height={1080} />
        <label text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label text={errors.join(" ")} translation={[120, 220]} width={1600} height={100} />
      </group>
    );
  }

  let videoRef!: VideoRef;
  const [position, setPosition] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [status, setStatus] = createSignal("loading");
  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(
    ([name, value]) => `${name}:${value}`,
  );
  const subtitleTracks = (props.source.subtitles ?? []).map(track => ({
    Language: languageCode(track.language),
    Description: track.label,
    TrackName: track.url,
  }));
  const seekBy = (delta: number) => {
    const end = duration();
    const target = Math.max(0, Math.min(end > 0 ? end : Number.MAX_SAFE_INTEGER, position() + delta));
    videoRef.seekTo(target);
  };

  return (
    <group>
      <video
        ref={videoRef}
        width={1920}
        height={1080}
        enableUI={true}
        enableTrickPlay={true}
        notificationInterval={2}
        onState={(state: string) => { setStatus(state); props.onState?.(state); }}
        onErrorMsg={(message: string) => props.onError?.(message)}
        onPosition={(seconds: number) => { setPosition(seconds); props.onPosition?.(seconds); }}
        onDuration={(seconds: number) => { setDuration(seconds); props.onDuration?.(seconds); }}
        content={
          <VideoContentNode
            title={props.title}
            url={props.source.url}
            streamformat={streamformat}
            httpHeaders={httpHeaders}
            subtitleTracks={subtitleTracks}
          />
        }
        control="play"
      />
      <rectangle color="0x101014D9" translation={[0,0]} width={1920} height={104} />
      <label color="0xFFFFFFFF" translation={[72,28]} text={props.title} width={1450} height={56} />
      <rectangle color="0x101014E8" translation={[0,930]} width={1920} height={150} />
      <label color="0xDADAE4FF" translation={[72,946]} text={`${clock(position())}  /  ${clock(duration())}     ·     ${status()==="playing"?"Reproduciendo":status()==="paused"?"Pausado":status()==="buffering"?"Cargando":status()}`} width={1500} height={38} />
      <button translation={[72,990]} text="−10 s" onButtonSelected={() => seekBy(-10)} />
      <button translation={[270,990]} text="Pausa" onButtonSelected={() => videoRef.pause()} />
      <button translation={[468,990]} text="Continuar" onButtonSelected={() => videoRef.resume()} />
      <button translation={[690,990]} text="+10 s" onButtonSelected={() => seekBy(10)} />
      <button translation={[888,990]} text="Reiniciar" onButtonSelected={() => videoRef.replay()} />
      <label color="0xBDBDC7FF" translation={[1120,1000]} text="Opciones (*) para audio y subtítulos · Atrás para salir" width={730} height={38} />
    </group>
  );
}
