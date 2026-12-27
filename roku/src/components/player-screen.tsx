import { VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { onCleanup, onMount } from "@roku-sdk/solid";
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

/** Full-screen Roku Video node. Native UI/trick-play owns all playback controls. */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group>
        <rectangle width={1920} height={1080} color="0x101014FF" />
        <label color="0xFFFFFFFF" text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label color="0xD0D0D8FF" text={errors.join(" ")} translation={[120, 220]} width={1600} height={120} />
      </group>
    );
  }

  let videoRef!: VideoRef;
  let restoredPosition = false;
  let lastPosition = props.initialPosition ?? 0;
  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(([name, value]) => `${name}:${value}`);
  const subtitleTracks = (props.source.subtitles ?? []).map(track => ({
    Language: languageCode(track.language),
    Description: track.label,
    TrackName: track.url,
  }));

  onMount(() => {
    videoRef?.gainFocus();
  });
  onCleanup(() => {
    if (videoRef) {
      try { videoRef.stop(); } catch (error) { console.warn("Could not stop Roku video node", error); }
    }
  });

  return (
    <video
      ref={(node: VideoRef) => { videoRef = node; }}
      width={1920}
      height={1080}
      enableUI={true}
      enableTrickPlay={true}
      notificationInterval={2}
      onState={(state: string) => props.onState?.(state)}
      onErrorMsg={(message: string) => props.onError?.(message)}
      onPosition={(seconds: number) => { lastPosition = seconds; props.onPosition?.(seconds); }}
      onDuration={(seconds: number) => {
        props.onDuration?.(seconds);
        if (!restoredPosition && (props.initialPosition ?? 0) > 5 && seconds > 0) {
          videoRef.seekTo(Math.min(props.initialPosition!, Math.max(0, seconds - 5)));
          restoredPosition = true;
        }
      }}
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
  );
}
