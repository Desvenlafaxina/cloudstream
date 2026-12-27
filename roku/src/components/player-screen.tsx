import { VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
import { useFocusable } from "@roku-sdk/navigation";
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
  onDiagnostic?: (message: string) => void;
  initialPosition?: number;
  focusId: object;
}

/**
 * Keep the playback surface deliberately small: a native Roku Video node
 * with its ContentNode child. Avoid custom pivot/overlay nodes in the video
 * subtree because they can interfere with SceneGraph's native player UI.
 */
export function PlayerScreen(props: PlayerScreenProps) {
  const errors = validatePlaybackSource(props.source);
  if (errors.length > 0) {
    return (
      <group>
        <rectangle width={1920} height={1080} color="0x080D16FF" />
        <label color="0xFFFFFFFF" text="No se puede reproducir esta fuente" translation={[120, 120]} width={1500} height={70} />
        <label color="0xD8E5F0FF" text={errors.join(" ")} translation={[120, 220]} width={1600} height={120} />
      </group>
    );
  }

  let videoRef: VideoRef | undefined;
  let restoredPosition = false;
  let hasStarted = false;
  const [currentState, setCurrentState] = createSignal("buffering");
  const [controlsVisible, setControlsVisible] = createSignal(false);
  const [positionSeconds, setPositionSeconds] = createSignal(0);
  const [durationSeconds, setDurationSeconds] = createSignal(0);
  const { ref: focusRef } = useFocusable({
    focusId: props.focusId,
    onKey: {
      back: press => {
        if (!press) return;
        try { videoRef?.stop(); } catch (error) { console.warn("Could not stop video before returning", error); }
        props.onExit?.();
      },
      play: press => {
        if (!press) return;
        setControlsVisible(true);
        if (currentState() === "playing") videoRef?.pause();
        else if (currentState() === "paused") videoRef?.resume();
        else videoRef?.play();
      },
      OK: press => { if (press) setControlsVisible(value => !value); },
      left: press => {
        if (!press || !videoRef) return;
        setControlsVisible(true);
        videoRef.seekTo(Math.max(0, positionSeconds() - 10));
      },
      right: press => {
        if (!press || !videoRef) return;
        setControlsVisible(true);
        videoRef.seekTo(Math.min(durationSeconds() || MAX_VOD_SECONDS, positionSeconds() + 10));
      },
    },
  });
  const attachVideoRef = (node: unknown) => {
    if (!node) return;
    focusRef(node);
    videoRef = node as VideoRef;
  };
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
    // Issue PLAY imperatively only after the Video node and its ContentNode
    // are mounted. A declarative control="play" can race content assignment
    // on Roku firmware and leave the player stuck at 0%.
    props.onDiagnostic?.("VIDEO NODE MONTADO · contenido asignado · formato=" + String(streamformat));
    try {
      videoRef.play();
      props.onDiagnostic?.("COMANDO PLAY ENVIADO AL VIDEO NODE");
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      props.onError?.("No se pudo iniciar el Video node: " + message);
    }
  });

  onCleanup(() => {
    try { videoRef?.stop(); } catch (error) { console.warn("Could not stop Roku video node", error); }
  });

  return (
    <group>
      <video
        ref={attachVideoRef}
        focusable={true}
        width={1920}
        height={1080}
        enableUI={true}
        enableTrickPlay={true}
        enableDecoderStats={true}
        notificationInterval={2}
        onState={(state: string) => {
          props.onDiagnostic?.("ESTADO DEL VIDEO: " + state + " · formato=" + String(streamformat) + " · host=" + ((/^https?:\/\/([^/:?#]+)/i.exec(props.source.url)?.[1]) ?? "desconocido"));
          setCurrentState(state);
          if (state === "playing") hasStarted = true;
          props.onState?.(state);
          if (state === "error") props.onError?.("Roku no pudo reproducir esta fuente.");
          // Do not navigate away on a "finished" notification unless playback
          // actually started. Some failed/empty streams report finished at startup.
          if (state === "finished" && !hasStarted) {
            props.onError?.("La fuente terminó antes de iniciar el video. Prueba otra fuente.");
          }
        }}
        onAvailableAudioTracks={(tracks: Array<{ Track: string; Language: string; Name: string; Format: string }>) => {
          props.onDiagnostic?.("PISTAS DE AUDIO: " + JSON.stringify(tracks));
          if (tracks.length === 0) props.onDiagnostic?.("ROKU NO DETECTÓ NINGUNA PISTA DE AUDIO EN ESTA FUENTE.");
        }}
        onCurrentAudioTrack={(track: string) => props.onDiagnostic?.("PISTA DE AUDIO ACTIVA: " + track)}
        audioSelectionPreferences={{ overrideSystem: false, values: [{ language: ["spa", "es", "eng"] }] }}
        mute={false}
        onErrorMsg={(message: string) => props.onError?.(message || "Error de reproducción en Roku.")}
        onErrorCode={(code: number) => props.onError?.("Error del reproductor Roku · código " + code + ".")}
        onErrorStr={(message: string) => props.onError?.(message)}
        onErrorInfo={(info: unknown) => {
          const detail = JSON.stringify(info);
          props.onDiagnostic?.("ERROR ESTRUCTURADO ROKU: " + detail);
          props.onError?.("Error del reproductor: " + detail.slice(0, 260));
        }}
        onPlayStartInfo={(info: unknown) => props.onDiagnostic?.("INICIO DE REPRODUCCIÓN: " + JSON.stringify(info))}
        onDecoderStats={(info: unknown) => props.onDiagnostic?.("DECODIFICADOR: " + JSON.stringify(info))}
        onDownloadedSegment={(info: unknown) => props.onDiagnostic?.("SEGMENTO DESCARGADO: " + JSON.stringify(info))}
        onStreamingSegment={(info: unknown) => props.onDiagnostic?.("SEGMENTO EN REPRODUCCIÓN: " + JSON.stringify(info))}
        onPosition={(value: number) => {
          if (!Number.isFinite(value) || value < 0 || value > MAX_VOD_SECONDS) return;
          setPositionSeconds(value);
          props.onPosition?.(value);
        }}
        onDuration={(value: number) => {
          if (!Number.isFinite(value) || value <= 0 || value > MAX_VOD_SECONDS) return;
          setDurationSeconds(value);
          props.onDuration?.(value);
          const resume = props.initialPosition ?? 0;
          if (!restoredPosition && resume > 5 && resume < value - 5 && videoRef) {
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
      />
    </group>
  );
}
