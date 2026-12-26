import { Video, VideoContentNode } from "@roku-sdk/components";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

export interface PlayerScreenProps {
  source: PlaybackSource;
  title: string;
  onState?: (state: string) => void;
  onError?: (message: string) => void;
}

/**
 * Roku-native playback surface. ExoPlayer/Media3 is not portable to Roku.
 * Roku's Video node handles decoding, trick-play and system captions.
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
        content={<VideoContentNode title={props.title} url={props.source.url} streamformat={streamformat} />}
        control="play"
      />
    </group>
  );
}
