import { KeyHandler, VideoContentNode, VideoSeekMode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

const MAX_VOD_SECONDS = 12 * 60 * 60;
const REMOTE_KEYS = ["back", "play", "playonly", "pause", "OK", "options", "left", "right", "up", "down", "rewind", "fastforward"] as const;

function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;
  return hours > 0
    ? hours + ":" + String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0")
    : minutes + ":" + String(remainder).padStart(2, "0");
}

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
 * Roku's KeyHandler owns SceneGraph key focus while the native Video node
 * renders. This avoids relying on the virtual navigation focus while a video
 * node is active. The overlay is a real sibling of Video, not just a signal.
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
  let audioClockDiagnosticState: "pending" | "missing" | "active" = "pending";
  let availableAudioTracks: Array<{ Track: string; Language: string; Name: string; Format: string; HasAccessibilityDescription: boolean; HasAccessibilityEAI: boolean }> = [];
  let activeAudioTrack = "";
  let availableSubtitleTracks: Array<{ TrackName: string; Language: string; Description: string; HasAccessibilityCaption: boolean; HasAccessibilityDescription: boolean; HasAccessibilitySign: boolean }> = [];
  let activeSubtitleTrack = "";
  let lastNativeAudioFormat = "";
  let lastNativeVideoFormat = "";
  const [currentState, setCurrentState] = createSignal("buffering");
  const [controlsVisible, setControlsVisible] = createSignal(true);
  const [positionSeconds, setPositionSeconds] = createSignal(0);
  const [durationSeconds, setDurationSeconds] = createSignal(0);
  const [audioStatus, setAudioStatus] = createSignal("Comprobando pistas de audio…");
  const [selectedAudioTrack, setSelectedAudioTrack] = createSignal<string | undefined>(undefined);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = createSignal<string>("");
  const [subtitleStatus, setSubtitleStatus] = createSignal("Subtítulos: sin comprobar");

  const seekBy = (delta: number) => {
    if (!videoRef) return;
    // Some Roku streams do not publish duration reliably. Seeking should still work
    // from the live position; use the VOD safety ceiling until duration is known.
    const reportedDuration = durationSeconds();
    const limit = Number.isFinite(reportedDuration) && reportedDuration > 0 ? reportedDuration : MAX_VOD_SECONDS;
    const target = Math.max(0, Math.min(Math.max(0, limit - 1), positionSeconds() + delta));
    try {
      props.onDiagnostic?.("SOLICITUD DE SEEK · actual=" + positionSeconds().toFixed(2) + " s · destino=" + target.toFixed(2) + " s · duración=" + reportedDuration.toFixed(2) + " s");
      videoRef.seekTo(target);
      setPositionSeconds(target);
    } catch (error) {
      props.onDiagnostic?.("FALLO AL BUSCAR: " + String(error));
    }
  };

  const onRemoteKey = ({ key, press }: { key: string; press: boolean }) => {
    if (!press) return;
    props.onDiagnostic?.("MANDO RECIBIDO: " + key);
    switch (key) {
      case "back":
        try { videoRef?.stop(); } catch (error) { console.warn("Could not stop video before returning", error); }
        props.onExit?.();
        break;
      case "play":
        setControlsVisible(true);
        if (currentState() === "playing") videoRef?.pause();
        else if (currentState() === "paused") videoRef?.resume();
        else videoRef?.play();
        break;
      case "playonly":
        setControlsVisible(true);
        videoRef?.resume();
        break;
      case "pause":
        setControlsVisible(true);
        videoRef?.pause();
        break;
      case "OK":
      case "options":
        setControlsVisible(value => !value);
        break;
      case "left":
      case "rewind":
        setControlsVisible(true);
        seekBy(key === "rewind" ? -15 : -5);
        break;
      case "right":
      case "fastforward":
        setControlsVisible(true);
        seekBy(key === "fastforward" ? 15 : 5);
        break;
      case "down":
        setControlsVisible(true);
        if (availableAudioTracks.length > 1) {
          const currentTrack = selectedAudioTrack() || activeAudioTrack;
          const current = availableAudioTracks.findIndex(track => track.Track === currentTrack);
          // If Roku has not emitted the active track yet, start with the first
          // available track instead of skipping directly to the second one.
          const nextIndex = current < 0 ? 0 : (current + 1) % availableAudioTracks.length;
          const next = availableAudioTracks[nextIndex];
          setSelectedAudioTrack(next.Track);
          setAudioStatus("Cambiando a: " + [next.Language, next.Name, next.Format].filter(Boolean).join(" / "));
          props.onDiagnostic?.("SOLICITUD DE CAMBIO DE AUDIO: " + next.Track);
        } else {
          setAudioStatus(availableAudioTracks.length === 1 ? "Solo hay una pista de audio" : "Roku no ha detectado pistas adicionales");
        }
        break;
      case "up": {
        setControlsVisible(true);
        if (availableSubtitleTracks.length === 0) {
          setSubtitleStatus("Esta fuente no ofrece pistas de subtítulos detectables.");
          break;
        }
        const currentTrack = selectedSubtitleTrack() || activeSubtitleTrack;
        const current = availableSubtitleTracks.findIndex(track => track.TrackName === currentTrack);
        const nextIndex = current < 0 ? 0 : (current + 1) % (availableSubtitleTracks.length + 1);
        if (nextIndex === availableSubtitleTracks.length) {
          setSelectedSubtitleTrack("");
          setSubtitleStatus("Subtítulos desactivados");
          props.onDiagnostic?.("SUBTÍTULOS DESACTIVADOS");
        } else {
          const next = availableSubtitleTracks[nextIndex];
          setSelectedSubtitleTrack(next.TrackName);
          setSubtitleStatus("Subtítulos: " + [next.Language, next.Description].filter(Boolean).join(" / "));
          props.onDiagnostic?.("SOLICITUD DE CAMBIO DE SUBTÍTULOS: " + next.TrackName);
        }
        break;
      }
    }
  };

  const attachVideoRef = (node: unknown) => {
    if (node) videoRef = node as VideoRef;
  };
  const reportNativeFormats = (stage: string) => {
    const nativeNode = videoRef as (VideoRef & { audioFormat?: string; videoFormat?: string }) | undefined;
    const videoFormat = nativeNode?.videoFormat || "sin dato";
    const audioFormat = nativeNode?.audioFormat || "sin dato";
    props.onDiagnostic?.("FORMATOS NATIVOS ROKU (" + stage + ") · video=" + videoFormat + " · audio=" + audioFormat);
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
    props.onDiagnostic?.("VIDEO NODE MONTADO · formato=" + String(streamformat));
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
    <KeyHandler keys={[...REMOTE_KEYS]} onKeyEvent={onRemoteKey} gainFocus>
      <group>
        <video
          ref={attachVideoRef}
          focusable={false}
          audioTrack={selectedAudioTrack()}
          width={1920}
          height={1080}
          enableUI={false}
          enableTrickPlay={true}
          seekMode={VideoSeekMode.Accurate}
          subtitleTrack={selectedSubtitleTrack()}
          enableDecoderStats={true}
          notificationInterval={1}
          onState={(state: string) => {
            setCurrentState(state);
            if (state === "playing") hasStarted = true;
            props.onDiagnostic?.("ESTADO DEL VIDEO: " + state);
            props.onState?.(state);
            if (state === "error") {
              reportNativeFormats("estado error");
              props.onError?.("Roku no pudo decodificar esta fuente.");
            }
            if (state === "finished" && !hasStarted) {
              props.onError?.("La fuente terminó antes de iniciar el video. Prueba otra fuente.");
            }
          }}
          onAvailableAudioTracks={(tracks: Array<{ Track: string; Language: string; Name: string; Format: string; HasAccessibilityDescription: boolean; HasAccessibilityEAI: boolean }>) => {
            availableAudioTracks = tracks ?? [];
            if (!availableAudioTracks.length) {
              setAudioStatus("ROKU NO DETECTA PISTAS DE AUDIO");
              props.onDiagnostic?.("ROKU NO DETECTÓ NINGUNA PISTA DE AUDIO EN ESTA FUENTE.");
            } else {
              const summary = availableAudioTracks.map(track => [track.Language, track.Name, track.Format].filter(Boolean).join(" / ")).join(" · ");
              setAudioStatus("Pistas detectadas: " + summary.slice(0, 130));
              props.onDiagnostic?.("PISTAS DE AUDIO: " + JSON.stringify(availableAudioTracks));
              if (!selectedAudioTrack()) {
                // Leave the track unset so Roku's native preferred-language and
                // codec-quality selection chooses a playable track automatically.
                props.onDiagnostic?.("SELECCIÓN AUTOMÁTICA NATIVA DE AUDIO · Roku elige idioma y formato compatible.");
              }
            }
          }}
          onAvailableSubtitleTracks={(tracks: Array<{ TrackName: string; Language: string; Description: string; HasAccessibilityCaption: boolean; HasAccessibilityDescription: boolean; HasAccessibilitySign: boolean }>) => {
            availableSubtitleTracks = tracks ?? [];
            setSubtitleStatus(availableSubtitleTracks.length ? "Subtítulos disponibles: " + availableSubtitleTracks.map(track => [track.Language, track.Description].filter(Boolean).join(" / ")).join(" · ").slice(0, 120) : "Esta fuente no contiene subtítulos detectables.");
            props.onDiagnostic?.("PISTAS DE SUBTÍTULOS: " + JSON.stringify(availableSubtitleTracks));
          }}
          onCurrentSubtitleTrack={(track: string) => {
            activeSubtitleTrack = track || "";
            if (activeSubtitleTrack) setSelectedSubtitleTrack(activeSubtitleTrack);
            setSubtitleStatus(track ? "Subtítulos activos: " + (availableSubtitleTracks.find(item => item.TrackName === track)?.Description ?? track) : "Subtítulos desactivados");
            props.onDiagnostic?.("PISTA DE SUBTÍTULOS ACTIVA: " + track);
          }}
          onCurrentAudioTrack={(track: string) => {
            activeAudioTrack = track || "";
            if (activeAudioTrack) setSelectedAudioTrack(activeAudioTrack);
            const detail = availableAudioTracks.find(item => item.Track === activeAudioTrack);
            setAudioStatus(track ? "Pista activa: " + (detail ? [detail.Language, detail.Name, detail.Format].filter(Boolean).join(" / ") : track) : (availableAudioTracks.length ? "Pista detectada; esperando selección de Roku…" : "Roku aún no ha confirmado una pista de audio."));
            props.onDiagnostic?.("PISTA DE AUDIO ACTIVA: " + track);
          }}
          mute={false}
          seamlessAudioTrackSelection={true}
          onErrorMsg={(message: string) => {
            reportNativeFormats("error");
            props.onError?.(message || "Error de reproducción en Roku.");
          }}
          onErrorCode={(code: number) => {
            reportNativeFormats("código " + code);
            props.onError?.("Error del reproductor Roku · código " + code + ".");
          }}
          onErrorStr={(message: string) => {
            reportNativeFormats("error");
            props.onError?.(message);
          }}
          onErrorInfo={(info: unknown) => {
            const detail = JSON.stringify(info);
            props.onDiagnostic?.("ERROR ESTRUCTURADO ROKU: " + detail);
            props.onError?.("Error del reproductor: " + detail.slice(0, 260));
          }}
          onPlayStartInfo={(info: unknown) => props.onDiagnostic?.("INICIO DE REPRODUCCIÓN: " + JSON.stringify(info))}
          onDecoderStats={(info: unknown) => props.onDiagnostic?.("DECODIFICADOR: " + JSON.stringify(info))}
          onDownloadedSegment={(info: unknown) => props.onDiagnostic?.("SEGMENTO DESCARGADO: " + JSON.stringify(info))}
          onStreamingSegment={(info: unknown) => props.onDiagnostic?.("SEGMENTO EN REPRODUCCIÓN: " + JSON.stringify(info))}
          onPositionInfo={(info: { audio: number; video: number; clip_id: number; epoch: number }) => {
            // audioFormat is a native read-only Video node field. The beta SDK
            // doesn't expose it as a typed prop, so read it through the node ref
            // for diagnosis without changing playback behavior.
            const nativeNode = videoRef as (VideoRef & { audioFormat?: string; videoFormat?: string }) | undefined;
            const nativeAudioFormat = nativeNode?.audioFormat ?? "";
            const nativeVideoFormat = nativeNode?.videoFormat ?? "";
            if (nativeVideoFormat && nativeVideoFormat !== lastNativeVideoFormat) {
              lastNativeVideoFormat = nativeVideoFormat;
              props.onDiagnostic?.("FORMATO DE VIDEO NATIVO ROKU: " + nativeVideoFormat);
            }
            if (nativeAudioFormat && nativeAudioFormat !== lastNativeAudioFormat) {
              lastNativeAudioFormat = nativeAudioFormat;
              props.onDiagnostic?.("FORMATO DE AUDIO NATIVO ROKU: " + nativeAudioFormat);
            }
            // Roku may report the first video frame before the audio pipeline
            // starts. Wait three seconds before diagnosing a missing audio clock.
            if (Number.isFinite(info.audio) && info.audio > 0 && audioClockDiagnosticState !== "active") {
              audioClockDiagnosticState = "active";
              props.onDiagnostic?.("RELOJ DE AUDIO ACTIVO · audio=" + info.audio.toFixed(2) + " s · video=" + info.video.toFixed(2) + " s");
            } else if (
              audioClockDiagnosticState === "pending" &&
              Number.isFinite(info.video) && info.video >= 3 &&
              (!Number.isFinite(info.audio) || info.audio <= 0)
            ) {
              audioClockDiagnosticState = "missing";
              props.onDiagnostic?.("EL VIDEO AVANZA PERO ROKU NO REPORTA RELOJ DE AUDIO · video=" + info.video.toFixed(2) + " s");
            }
          }}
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
        {controlsVisible() ? (
          <>
            <group>
              <rectangle width={1920} height={150} color="0x07070BEA" />
              {props.posterUrl ? <poster shaderCompatible uri={props.posterUrl} translation={[64, 28]} width={68} height={94} loadDisplayMode="scaleToFit" /> : null}
              <label translation={[props.posterUrl ? 158 : 72, 38]} text="REPRODUCIENDO EN STREAMBOX" color="0xE50914FF" width={900} height={26} font="font:SmallBoldSystemFont" />
              <label translation={[props.posterUrl ? 158 : 72, 72]} text={props.title} color="0xFFFFFFFF" width={1450} height={54} font="font:LargeBoldSystemFont" />
              <label translation={[1600, 62]} text={currentState().toUpperCase()} color={currentState() === "playing" ? "0x72D99AFF" : "0xF2C36BFF"} width={250} height={32} font="font:MediumBoldSystemFont" />
            </group>
            <group translation={[0, 740]}>
              <rectangle width={1920} height={340} color="0x07070BF2" />
              <label translation={[72, 26]} text={formatClock(positionSeconds()) + "   /   " + formatClock(durationSeconds())} color="0xFFFFFFFF" width={480} height={34} font="font:MediumBoldSystemFont" />
              <label translation={[1380, 28]} text={currentState() === "playing" ? "EN REPRODUCCIÓN" : currentState().toUpperCase()} color="0xAFAFB8FF" width={460} height={30} />
              <rectangle translation={[72, 78]} width={1780} height={9} color="0x45454EFF" effect={<effect borderRadius={5} />} />
              <rectangle translation={[72, 78]} width={durationSeconds() > 0 ? Math.max(0, Math.min(1780, 1780 * positionSeconds() / durationSeconds())) : 0} height={9} color="0xE50914FF" effect={<effect borderRadius={5} />} />
              <rectangle translation={[durationSeconds() > 0 ? 67 + Math.max(0, Math.min(1780, 1780 * positionSeconds() / durationSeconds())) : 67, 72]} width={20} height={20} color="0xFFFFFFFF" effect={<effect borderRadius={10} />} />
              <group translation={[600, 112]}>
                <rectangle width={180} height={70} color="0x24242AFF" effect={<effect borderRadius={12} />} />
                <label translation={[0, 17]} text="↶   −15 s" color="0xFFFFFFFF" width={180} height={38} font="font:MediumBoldSystemFont" />
                <group translation={[210, 0]}>
                  <rectangle width={220} height={70} color="0xE50914FF" effect={<effect borderRadius={12} />} />
                  <label translation={[0, 15]} text={currentState() === "playing" ? "Ⅱ   PAUSAR" : "▶   REPRODUCIR"} color="0xFFFFFFFF" width={220} height={40} font="font:MediumBoldSystemFont" />
                </group>
                <group translation={[460, 0]}>
                  <rectangle width={180} height={70} color="0x24242AFF" effect={<effect borderRadius={12} />} />
                  <label translation={[0, 17]} text="+15 s   ↷" color="0xFFFFFFFF" width={180} height={38} font="font:MediumBoldSystemFont" />
                </group>
              </group>
              <label translation={[72, 210]} text={audioStatus()} color={audioStatus().includes("NO DETECTA") || audioStatus().includes("No hay") ? "0xF0A09AFF" : "0xA9DDBAFF"} width={850} height={30} />
              <label translation={[1000, 210]} text={subtitleStatus()} color={subtitleStatus().includes("no contiene") || subtitleStatus().includes("no ofrece") ? "0xF0A09AFF" : "0xA9DDBAFF"} width={840} height={30} />
              <label translation={[72, 270]} text="MANDO: OK muestra/oculta controles   ·   ◀/▶ busca ±5 s   ·   REW/FF ±15 s   ·   ↑ subtítulos   ·   ↓ audio   ·   BACK volver" color="0x85858FFF" width={1770} height={30} font="font:SmallSystemFont" />
            </group>
          </>
        ) : null}
      </group>
    </KeyHandler>
  );
}
