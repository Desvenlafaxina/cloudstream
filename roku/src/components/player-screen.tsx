import { VideoContentNode } from "@roku-sdk/components";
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

/**
 * Roku-native Video node. The OS owns trick-play controls and caption UI.
 * Sidecar subtitles are registered as Roku SubtitleTracks (SRT/TTML/DFXP).
 */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group width={1920} height={1080}>
        <rectangle color="0x101014FF" width={1920} height={1080} />
        <label text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label text={errors.join(" ")} translation={[120, 220]} width={1600} height={100} />
      </group>
    );
  }

  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(
    ([name, value]) => `${name}:${value}`,
  );
  const subtitleTracks = (props.source.subtitles ?? []).map(track => ({
    Language: languageCode(track.language),
    Description: track.label,
    TrackName: track.url,
  }));

  return (
    <group width={1920} height={1080}>
      <video
        width={1920}
        height={1080}
        enableUI={true}
        enableTrickPlay={true}
        notificationInterval={5}
        onState={(state: string) => props.onState?.(state)}
        onErrorMsg={(message: string) => props.onError?.(message)}
        onPosition={(seconds: number) => props.onPosition?.(seconds)}
        onDuration={(seconds: number) => props.onDuration?.(seconds)}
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
    </group>
  );
}
