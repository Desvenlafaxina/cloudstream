import { VideoContentNode, type VideoRef, Focusable, FocusableGroup } from "@roku-sdk/components";
import { createSignal } from "@roku-sdk/solid";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

export interface PlayerScreenProps {
  source: PlaybackSource;
  title: string;
  onExit?: () => void;
  onState?: (state: string) => void;
  onError?: (message: string) => void;
  onPosition?: (seconds: number) => void;
  onDuration?: (seconds: number) => void;
  initialPosition?: number;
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

/** Roku's native video node handles decoding, trick-play and its system track menu. */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group>
        <rectangle color="0x101014FF" width={1920} height={1080} />
        <label color="0xFFFFFFFF" text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label color="0xD0D0D8FF" text={errors.join(" ")} translation={[120, 220]} width={1600} height={100} />
        <FocusableGroup>
          <Focusable id="player-error-back" hasPreferredFocus={true}>
            <button translation={[120, 360]} text="Volver a la ficha" onButtonSelected={() => props.onExit?.()} />
          </Focusable>
        </FocusableGroup>
      </group>
    );
  }

  let videoRef!: VideoRef;
  const [position, setPosition] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [status, setStatus] = createSignal("loading");
  let restoredPosition = false;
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
    if (!Number.isFinite(end) || end <= 0) return;
    const target = Math.max(0, Math.min(end, position() + delta));
    videoRef.seekTo(target);
  };
  const progressWidth = () => duration() > 0
    ? Math.max(0, Math.min(1776, 1776 * position() / duration()))
    : 0;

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
        onErrorMsg={(message: string) => { setStatus("error"); props.onError?.(message); }}
        onPosition={(seconds: number) => { setPosition(seconds); props.onPosition?.(seconds); }}
        onDuration={(seconds: number) => { setDuration(seconds); props.onDuration?.(seconds); if (!restoredPosition && (props.initialPosition ?? 0) > 5 && seconds > 0) { videoRef.seekTo(Math.min(props.initialPosition!, Math.max(0, seconds - 5))); restoredPosition = true; } }}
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
      <label color="0xFFFFFFFF" translation={[72,28]} text={props.title} width={1600} height={56} />
      <rectangle color="0x101014E8" translation={[0,900]} width={1920} height={180} />
      <label color="0xDADAE4FF" translation={[72,914]} text={`${clock(position())} / ${clock(duration())}  ·  ${status()==="playing"?"Reproduciendo":status()==="paused"?"Pausado":status()==="buffering"?"Cargando":status()}`} width={1500} height={34} />
      <rectangle color="0x555560FF" translation={[72,958]} width={1776} height={7} />
      <rectangle color="0xE5E5EEFF" translation={[72,958]} width={progressWidth()} height={7} />
      <FocusableGroup>
        <Focusable id="player-exit" hasPreferredFocus={true} nextFocusRight="player-back10">
          <button translation={[72,985]} text="Volver a la ficha" onButtonSelected={() => props.onExit?.()} />
        </Focusable>
        <Focusable id="player-back10" nextFocusLeft="player-exit" nextFocusRight="player-pause">
          <button translation={[330,985]} text="−10 s" onButtonSelected={() => seekBy(-10)} />
        </Focusable>
        <Focusable id="player-pause" nextFocusLeft="player-back10" nextFocusRight="player-resume">
          <button translation={[500,985]} text="Pausa" onButtonSelected={() => videoRef.pause()} />
        </Focusable>
        <Focusable id="player-resume" nextFocusLeft="player-pause" nextFocusRight="player-forward10">
          <button translation={[680,985]} text="Continuar" onButtonSelected={() => videoRef.resume()} />
        </Focusable>
        <Focusable id="player-forward10" nextFocusLeft="player-resume" nextFocusRight="player-restart">
          <button translation={[900,985]} text="+10 s" onButtonSelected={() => seekBy(10)} />
        </Focusable>
        <Focusable id="player-restart" nextFocusLeft="player-forward10">
          <button translation={[1070,985]} text="Reiniciar" onButtonSelected={() => videoRef.replay()} />
        </Focusable>
      </FocusableGroup>
      <label color="0xBDBDC7FF" translation={[1280,914]} text={`Audio: menú Roku (*)  ·  Subtítulos: ${subtitleTracks.length ? `${subtitleTracks.length} disponibles` : "—"}`} width={590} height={34} />
    </group>
  );
}
