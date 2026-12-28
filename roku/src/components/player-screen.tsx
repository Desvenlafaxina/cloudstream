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
  let lastSeekAt = 0;
  let lastSeekDirection = 0;
  const [currentState, setCurrentState] = createSignal("buffering");
  const [controlsVisible, setControlsVisible] = createSignal(true);
  const [positionSeconds, setPositionSeconds] = createSignal(0);
  const [durationSeconds, setDurationSeconds] = createSignal(0);
  const [audioStatus, setAudioStatus] = createSignal("Comprobando pistas de audio…");
  const [selectedAudioTrack, setSelectedAudioTrack] = createSignal<string | undefined>(undefined);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = createSignal<string>("");
  const [subtitleStatus, setSubtitleStatus] = createSignal("Subtítulos: sin comprobar");
  const [focusedControl, setFocusedControl] = createSignal(2);

  const seekBy = (delta: number) => {
    if (!videoRef || !Number.isFinite(delta) || delta === 0) return;
    // Roku Video seek positions are seconds. Debounce duplicate remote key-downs.
    const now = Date.now();
    const direction = Math.sign(delta);
    if (direction === lastSeekDirection && now - lastSeekAt < 220) return;
    lastSeekAt = now;
    lastSeekDirection = direction;
    const current = Math.max(0, Math.min(MAX_VOD_SECONDS, positionSeconds()));
    const reportedDuration = durationSeconds();
    const limit = Number.isFinite(reportedDuration) && reportedDuration > 0
      ? Math.min(reportedDuration, MAX_VOD_SECONDS)
      : MAX_VOD_SECONDS;
    const target = Math.max(0, Math.min(Math.max(0, limit - 1), current + delta));
    try {
      props.onDiagnostic?.("SEEK · paso=" + delta + " s · actual=" + current.toFixed(2) + " s · destino=" + target.toFixed(2) + " s · duración=" + reportedDuration.toFixed(2) + " s");
      videoRef.seekTo(Math.round(target));
      setPositionSeconds(target);
    } catch (error) {
      props.onDiagnostic?.("FALLO AL BUSCAR: " + String(error));
    }
  };

  const cycleAudio = () => {
    if (availableAudioTracks.length > 1) {
      const currentTrack = selectedAudioTrack() || activeAudioTrack;
      const current = availableAudioTracks.findIndex(track => track.Track === currentTrack);
      const next = availableAudioTracks[current < 0 ? 0 : (current + 1) % availableAudioTracks.length];
      setSelectedAudioTrack(next.Track);
      setAudioStatus("Cambiando a: " + [next.Language, next.Name, next.Format].filter(Boolean).join(" / "));
      props.onDiagnostic?.("SOLICITUD DE CAMBIO DE AUDIO: " + next.Track);
    } else setAudioStatus(availableAudioTracks.length === 1 ? "Solo hay una pista de audio" : "Roku no ha detectado pistas adicionales");
  };
  const cycleSubtitles = () => {
    if (!availableSubtitleTracks.length) { setSubtitleStatus("Esta fuente no ofrece pistas de subtítulos detectables."); return; }
    const currentTrack = selectedSubtitleTrack() || activeSubtitleTrack;
    const current = availableSubtitleTracks.findIndex(track => track.TrackName === currentTrack);
    const nextIndex = current < 0 ? 0 : (current + 1) % (availableSubtitleTracks.length + 1);
    if (nextIndex === availableSubtitleTracks.length) {
      setSelectedSubtitleTrack(""); setSubtitleStatus("Subtítulos desactivados"); props.onDiagnostic?.("SUBTÍTULOS DESACTIVADOS");
    } else {
      const next = availableSubtitleTracks[nextIndex]; setSelectedSubtitleTrack(next.TrackName);
      setSubtitleStatus("Subtítulos: " + [next.Language, next.Description].filter(Boolean).join(" / "));
      props.onDiagnostic?.("SOLICITUD DE CAMBIO DE SUBTÍTULOS: " + next.TrackName);
    }
  };
  const activateControl = (index: number) => {
    switch (index) {
      case 0: seekBy(-15); break;
      case 1: seekBy(-5); break;
      case 2: if (currentState() === "playing") videoRef?.pause(); else videoRef?.resume(); break;
      case 3: seekBy(5); break;
      case 4: seekBy(15); break;
      case 5: cycleAudio(); break;
      case 6: cycleSubtitles(); break;
    }
  };
  const onRemoteKey = ({ key, press }: { key: string; press: boolean }) => {
    if (!press) return;
    props.onDiagnostic?.("MANDO RECIBIDO: " + key);
    switch (key) {
      case "back":
        try { videoRef?.stop(); } catch (error) { console.warn("Could not stop video before returning", error); }
        props.onExit?.(); break;
      case "play":
        setControlsVisible(true);
        if (currentState() === "playing") videoRef?.pause(); else videoRef?.resume();
        break;
      case "playonly": setControlsVisible(true); videoRef?.resume(); break;
      case "pause": setControlsVisible(true); videoRef?.pause(); break;
      case "OK":
        if (!controlsVisible()) { setFocusedControl(2); setControlsVisible(true); }
        else activateControl(focusedControl());
        break;
      case "options": setControlsVisible(value => !value); break;
      case "left":
      case "right":
        if (controlsVisible()) {
          const direction = key === "right" ? 1 : -1;
          setFocusedControl(index => (index + direction + 7) % 7);
        } else { setControlsVisible(true); seekBy(key === "right" ? 5 : -5); }
        break;
      case "rewind": setControlsVisible(true); seekBy(-15); break;
      case "fastforward": setControlsVisible(true); seekBy(15); break;
      case "down": setControlsVisible(true); cycleAudio(); break;
      case "up": setControlsVisible(true); cycleSubtitles(); break;
    }
  };
  const attachVideoRef = (node: unknown) => {
    if (node) videoRef = node as VideoRef;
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
          enableTrickPlay={false}
          seekMode={VideoSeekMode.Accurate}
          subtitleTrack={selectedSubtitleTrack()}
          enableDecoderStats={true}
          notificationInterval={1}
          onState={(state: string) => {
            setCurrentState(state);
            if (state === "playing") { hasStarted = true; setControlsVisible(false); }
            props.onDiagnostic?.("ESTADO DEL VIDEO: " + state);
            props.onState?.(state);
            if (state === "error") props.onError?.("Roku no pudo reproducir esta fuente.");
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
            setAudioStatus(track ? "Pista activa: " + (detail ? [detail.Language, detail.Name, detail.Format].filter(Boolean).join(" / ") : track) : "No hay pista de audio activa");
            props.onDiagnostic?.("PISTA DE AUDIO ACTIVA: " + track);
          }}
          mute={false}
          seamlessAudioTrackSelection={true}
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
          onPositionInfo={(info: { audio: number; video: number; clip_id: number; epoch: number }) => {
            // audioFormat is a native read-only Video node field. The beta SDK
            // doesn't expose it as a typed prop, so read it through the node ref
            // for diagnosis without changing playback behavior.
            const nativeAudioFormat = (videoRef as (VideoRef & { audioFormat?: string }) | undefined)?.audioFormat ?? "";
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
              httpHeaders={httpHeaders}
              subtitleTracks={subtitleTracks}
            />
          }
        />
        {controlsVisible() ? (
          <group translation={[0, 850]}>
            <rectangle width={1920} height={230} color="0x080609F0" effect={<effect borderRadius={[22, 22, 0, 0]} />} />
            <label translation={[70, 16]} text={props.title} color="0xFFFFFFFF" width={1500} height={38} font="font:MediumBoldSystemFont" />
            <label translation={[70, 54]} text={currentState() === "playing" ? "REPRODUCIENDO" : currentState().toUpperCase()} color="0x8AE7B7FF" width={500} height={28} font="font:SmallBoldSystemFont" />
            <label translation={[70, 88]} text="◀ / ▶: elegir control     OK: ejecutar     PLAY: pausar/reanudar     BACK: salir" color="0xE2DCE0FF" width={1780} height={26} />
            <rectangle translation={[70, 124]} width={1780} height={7} color="0x244C3AFF" effect={<effect borderRadius={3} />} />
            <rectangle translation={[70, 124]} width={durationSeconds() > 0 ? Math.max(0, Math.min(1780, 1780 * positionSeconds() / durationSeconds())) : 0} height={7} color="0x65D99EFF" effect={<effect borderRadius={3} />} />
            <label translation={[70, 140]} text={formatClock(positionSeconds()) + "  /  " + formatClock(durationSeconds())} color="0xFFFFFFFF" width={400} height={28} />
            <group translation={[70, 174]}>
              <rectangle width={240} height={42} color={focusedControl() === 0 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[0, 7]} width={240} height={28} text="−15 s" color={focusedControl() === 0 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[252, 0]} width={240} height={42} color={focusedControl() === 1 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[252, 7]} width={240} height={28} text="−5 s" color={focusedControl() === 1 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[504, 0]} width={240} height={42} color={focusedControl() === 2 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[504, 7]} width={240} height={28} text={currentState() === "playing" ? "PAUSAR" : "REANUDAR"} color={focusedControl() === 2 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[756, 0]} width={240} height={42} color={focusedControl() === 3 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[756, 7]} width={240} height={28} text="+5 s" color={focusedControl() === 3 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[1008, 0]} width={240} height={42} color={focusedControl() === 4 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[1008, 7]} width={240} height={28} text="+15 s" color={focusedControl() === 4 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[1260, 0]} width={240} height={42} color={focusedControl() === 5 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[1260, 7]} width={240} height={28} text="AUDIO" color={focusedControl() === 5 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
              <rectangle translation={[1512, 0]} width={240} height={42} color={focusedControl() === 6 ? "0x65D99EFF" : "0x24352FFF"} effect={<effect borderRadius={8} />} />
              <label translation={[1512, 7]} width={240} height={28} text="SUBTÍTULOS" color={focusedControl() === 6 ? "0x07130EFF" : "0xFFFFFFFF"} horizAlign="center" />
            </group>
            <label translation={[70, 220]} text={audioStatus()} color={audioStatus().includes("NO DETECTA") || audioStatus().includes("No hay") ? "0xFFB39FFF" : "0xE0D6DAFF"} width={850} height={26} />
            <label translation={[960, 220]} text={subtitleStatus()} color={subtitleStatus().includes("no contiene") || subtitleStatus().includes("no ofrece") ? "0xFFB39FFF" : "0xE0D6DAFF"} width={890} height={26} />
          </group>
        ) : null}
      </group>
    </KeyHandler>
  );
}
