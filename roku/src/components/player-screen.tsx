import { KeyHandler, VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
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

/**
 * The screen is mounted only after the user chooses a source. Set the Video
 * control declaratively alongside its ContentNode so Roku receives content
 * before the PLAY command (the sequence in the official RSG 2.0 example).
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
  const [control, setControl] = createSignal<"none" | "play">("none");
  let restoredPosition = false;
  let lastErrorCode: number | undefined;
  let lastErrorStr = "";
  let lastErrorInfo = "";
  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(([name, value]) => `${name}:${value}`);
  const subtitleTracks = (props.source.subtitles ?? []).map(track => ({
    Language: languageCode(track.language),
    Description: track.label,
    TrackName: track.url,
  }));
  const reportError = (message: string) => {
    const details = [
      message,
      lastErrorCode !== undefined ? `Código Roku: ${lastErrorCode}` : "",
      lastErrorStr,
      lastErrorInfo,
    ].filter(Boolean).join(" · ");
    props.onError?.(details || "Roku informó un error de reproducción sin detalles.");
  };

  onMount(() => {
    if (!videoRef) {
      props.onError?.("Roku no creó la referencia del reproductor de vídeo.");
      return;
    }
    // focus() is optional in the SDK ref type on some runtime builds.
    try {
      videoRef.focus?.();
      console.log("StreamBox Video mounted", {
        title: props.title,
        format: streamformat,
        url: props.source.url,
        playControl: "play",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("StreamBox could not focus native Video node", message);
      props.onError?.("No se pudo enfocar el reproductor nativo: " + message);
    }
    // Apply PLAY only after the VideoContentNode has been assigned.
    setControl("play");
  });

  onCleanup(() => {
    if (videoRef) {
      try { videoRef.stop(); } catch (error) { console.warn("Could not stop Roku video node", error); }
    }
  });

  return (
    <KeyHandler keys={["back"]} gainFocus onKeyEvent={({ key, press }) => {
      if (press && key === "back") {
        try { videoRef?.stop(); } catch (error) { console.warn("Could not stop video on Back", error); }
        props.onExit?.();
      }
    }}>
      <video
        ref={videoRef}
        focusable={true}
        width={1920}
        height={1080}
        enableUI={true}
        enableTrickPlay={true}
        enableDecoderStats={true}
        notificationInterval={2}
        onState={(state: string) => {
          console.log("StreamBox video state", state);
          props.onState?.(state);
          if (state === "error") reportError("El reproductor de Roku no pudo abrir el flujo.");
        }}
        onErrorMsg={(message: string) => reportError(message)}
        onErrorCode={(code: number) => { lastErrorCode = code; reportError("Error HTTP o del reproductor."); }}
        onErrorStr={(message: string) => { lastErrorStr = message; reportError("Detalle técnico de Roku."); }}
        onErrorInfo={(info) => {
          lastErrorInfo = [info.category, info.source, info.dbgmsg, `errcode=${info.errcode}`].filter(Boolean).join("/");
          reportError("Diagnóstico interno de Roku.");
        }}
        onPlayStartInfo={(info) => console.log("StreamBox play-start diagnostics", info)}
        onDownloadedSegment={(info) => console.log("StreamBox downloaded segment", info)}
        onStreamingSegment={(info) => console.log("StreamBox streaming segment", info)}
        onDecoderStats={(stats) => {
          if (stats.streamErrorCount > 0) console.warn("Roku decoder stream errors", stats);
        }}
        onPosition={(seconds: number) => props.onPosition?.(seconds)}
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
        control={control()}
      />
    </KeyHandler>
  );
}
