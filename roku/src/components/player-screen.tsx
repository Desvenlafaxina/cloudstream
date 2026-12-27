import { VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
import { useFocusable } from "@roku-sdk/navigation";
import { KeyHandler } from "@roku-sdk/components";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

const MAX_VOD_SECONDS = 12 * 60 * 60;

export interface PlayerScreenProps {
  source: PlaybackSource;
  title: string;
  posterUrl?: string;
  onExit?: () => void;
  onState?: (state: string) => void;
  onError?: (message: string) => void;
  onPosition?: (seconds: number) => void;
  onDuration?: (seconds: number) => void;
  initialPosition?: number;
  focusId: object;
}

/**
 * Keep playback controls native. Roku's Video node already supplies the
 * familiar progress/trick-play UI, buffering feedback and caption dialog.
 * A second custom overlay used to fight for focus and show bogus runtimes.
 */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group>
        <rectangle width={1920} height={1080} color="0x100D18FF" />
        <label color="0xFFFFFFFF" text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label color="0xD8D0E4FF" text={errors.join(" ")} translation={[120, 220]} width={1600} height={120} />
      </group>
    );
  }

  let videoRef!: VideoRef;
  const { ref: focusRef } = useFocusable({ focusId: props.focusId });
  const attachVideoRef = (node: unknown) => {
    focusRef(node);
    videoRef = node as VideoRef;
  };
  let restoredPosition = false;
  let exitRequested = false;
  const requestExit = () => {
    if (exitRequested) return;
    exitRequested = true;
    props.onExit?.();
  };
  const [control, setControl] = createSignal<"none" | "play">("none");
  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(([name, value]) => `${name}:${value}`);
  const subtitleTracks = (props.source.subtitles ?? []).map(track => ({
    Language: track.language ?? "und",
    Description: track.label,
    TrackName: track.url,
  }));

  onMount(() => {
    if (!videoRef) {
      props.onError?.("Roku no creó la referencia del reproductor de vídeo.");
      return;
    }
    // Assign the control only after the content node has been mounted.
    setControl("play");
  });

  onCleanup(() => {
    if (videoRef) {
      try { videoRef.stop(); } catch (error) { console.warn("Could not stop Roku video node", error); }
    }
  });

  return (
    <KeyHandler
      keys={["back"]}
      bubbleUnhandledKeys={true}
      onKeyEvent={({ key, press }) => {
        if (press && key === "back") requestExit();
      }}
    >
    <video
      ref={attachVideoRef}
      focusable={true}
      width={1920}
      height={1080}
      enableUI={true}
      enableTrickPlay={true}
      pivotNode={
        <group>
          <rectangle width={1920} height={1080} color="0x000000B8" />
          <poster shaderCompatible uri={props.posterUrl ?? ""} translation={[1210, 300]} width={220} height={330} loadDisplayMode="scaleToFit" visible={!!props.posterUrl} />
          <label translation={[1460, 350]} text="EN PAUSA" color="0xD0D0D0FF" width={360} height={42} />
          <label translation={[1460, 410]} text={props.title} color="0xFFFFFFFF" width={400} height={110} font="font:LargeBoldSystemFont" />
        </group>
      }
      notificationInterval={2}
      onState={(state: string) => {
        props.onState?.(state);
        if (state === "error") props.onError?.("Roku no pudo reproducir esta fuente.");
        if (state === "finished") requestExit();
      }}
      onErrorMsg={(message: string) => props.onError?.(message || "Error de reproducción en Roku.")}
      onErrorCode={(code: number) => props.onError?.("Error del reproductor Roku · código " + code + ".")}
      onErrorStr={(message: string) => props.onError?.(message)}
      onPosition={(value: number) => {
        // SceneGraph reports seconds. Reject invalid/live-clock values so they
        // can never poison the saved resume point or show a multi-day runtime.
        if (!Number.isFinite(value) || value < 0 || value > MAX_VOD_SECONDS) return;
        props.onPosition?.(value);
      }}
      onDuration={(value: number) => {
        // A normal VOD runtime is seconds; 12h is a conservative sanity ceiling.
        if (!Number.isFinite(value) || value <= 0 || value > MAX_VOD_SECONDS) return;
        props.onDuration?.(value);
        const resume = props.initialPosition ?? 0;
        if (!restoredPosition && resume > 5 && resume < value - 5) {
          videoRef.seekTo(resume);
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
      control={control()}
    />
    </KeyHandler>
  );
}
