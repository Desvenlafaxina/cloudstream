import { KeyHandler, VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

type AudioTrack = { Track: string; Language: string; Name: string; Format: string };
type SubtitleTrack = { TrackName: string; Language: string; Description: string };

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

const formatTime = (seconds: number) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return h > 0
    ? String(h) + ":" + String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0")
    : String(m) + ":" + String(s).padStart(2, "0");
};

/** Native Roku Video node with StreamBox's own remote-driven playback overlay. */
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
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  const [control, setControl] = createSignal<"none" | "play">("none");
  const [playing, setPlaying] = createSignal(true);
  const [controlsVisible, setControlsVisible] = createSignal(false);
  const [settingsVisible, setSettingsVisible] = createSignal(false);
  const [settingsIndex, setSettingsIndex] = createSignal(0);
  const [position, setPosition] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [audioTracks, setAudioTracks] = createSignal<AudioTrack[]>([]);
  const [subtitleTracks, setSubtitleTracks] = createSignal<SubtitleTrack[]>([]);
  const [audioIndex, setAudioIndex] = createSignal(0);
  const [subtitleIndex, setSubtitleIndex] = createSignal(-1);
  const [notice, setNotice] = createSignal("");
  let restoredPosition = false;
  let lastErrorCode: number | undefined;
  let lastErrorStr = "";
  let lastErrorInfo = "";
  const streamformat = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(([name, value]) => `${name}:${value}`);
  const subtitleMetadata = (props.source.subtitles ?? []).map(track => ({
    Language: languageCode(track.language),
    Description: track.label,
    TrackName: track.url,
  }));
  const selectedAudio = () => audioTracks()[audioIndex()];
  const selectedSubtitle = () => subtitleIndex() < 0 ? undefined : subtitleTracks()[subtitleIndex()];
  const clearHideTimer = () => {
    if (hideTimer !== undefined) clearTimeout(hideTimer);
    hideTimer = undefined;
  };
  const scheduleHide = () => {
    clearHideTimer();
    hideTimer = setTimeout(() => {
      if (playing()) {
        setControlsVisible(false);
        setSettingsVisible(false);
      } else {
        setControlsVisible(false);
        setSettingsVisible(false);
      }
    }, 5500);
  };
  const revealControls = () => {
    setControlsVisible(true);
    scheduleHide();
  };
  const reportError = (message: string) => {
    const details = [
      message,
      lastErrorCode !== undefined ? `Código Roku: ${lastErrorCode}` : "",
      lastErrorStr,
      lastErrorInfo,
    ].filter(Boolean).join(" · ");
    props.onError?.(details || "Roku informó un error de reproducción sin detalles.");
  };
  const seekBy = (delta: number) => {
    const target = Math.max(0, Math.min(duration() || Number.MAX_SAFE_INTEGER, position() + delta));
    try {
      videoRef.seekTo(target);
      setPosition(target);
      revealControls();
    } catch (error) {
      console.warn("StreamBox seek failed", error);
    }
  };
  const togglePlayback = () => {
    try {
      if (playing()) {
        videoRef.pause();
        setPlaying(false);
        setControlsVisible(true);
        scheduleHide();
      } else {
        videoRef.resume();
        setPlaying(true);
        setControlsVisible(true);
        setSettingsVisible(false);
        scheduleHide();
      }
    } catch (error) {
      console.warn("StreamBox pause/resume failed", error);
    }
  };
  const cycleSetting = (direction: number) => {
    if (settingsIndex() === 0 && audioTracks().length) {
      setAudioIndex(index => (index + direction + audioTracks().length) % audioTracks().length);
    } else if (settingsIndex() === 1 && subtitleTracks().length) {
      setSubtitleIndex(index => {
        const count = subtitleTracks().length + 1;
        return (index + direction + count) % count - 1;
      });
    } else if (settingsIndex() === 2) {
      setNotice("La calidad HLS se adapta automáticamente a la conexión. Esta fuente no expone un selector manual a Roku.");
    } else {
      setNotice("Esta fuente no ofrece más pistas para esta opción.");
    }
    revealControls();
  };

  onMount(() => {
    if (!videoRef) {
      props.onError?.("Roku no creó la referencia del reproductor de vídeo.");
      return;
    }
    try {
      videoRef.focus?.();
      console.log("StreamBox Video mounted", {
        title: props.title, format: streamformat, url: props.source.url, playControl: "play",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("StreamBox could not focus native Video node", message);
      props.onError?.("No se pudo enfocar el reproductor nativo: " + message);
    }
    setControl("play");
  });

  onCleanup(() => {
    clearHideTimer();
    if (videoRef) {
      try { videoRef.stop(); } catch (error) { console.warn("Could not stop Roku video node", error); }
    }
  });

  const progressWidth = () => duration() > 0 ? Math.max(0, Math.min(1500, 1500 * position() / duration())) : 0;

  return (
    <KeyHandler keys={["up", "down", "left", "right", "OK", "back"]} gainFocus onKeyEvent={({ key, press }) => {
      if (!press) return;
      if (key === "back") {
        clearHideTimer();
        try { videoRef?.stop(); } catch (error) { console.warn("Could not stop video on Back", error); }
        props.onExit?.();
        return;
      }
      if (!controlsVisible()) {
        if (key === "OK") {
          togglePlayback();
          return;
        }
        revealControls();
        return;
      }
      if (key === "up") {
        setSettingsVisible(value => !value);
        revealControls();
      } else if (key === "down") {
        if (settingsVisible()) setSettingsVisible(false);
        else setSettingsVisible(true);
        revealControls();
      } else if (settingsVisible() && (key === "left" || key === "right")) {
        cycleSetting(key === "right" ? 1 : -1);
      } else if (settingsVisible() && key === "OK") {
        setSettingsIndex(index => (index + 1) % 3);
        setNotice("");
        revealControls();
      } else if (key === "left") {
        seekBy(-10);
      } else if (key === "right") {
        seekBy(10);
      } else if (key === "OK") {
        togglePlayback();
      }
    }}>
      <group width={1920} height={1080}>
        <video
          ref={videoRef}
          focusable={false}
          width={1920}
          height={1080}
          enableUI={false}
          enableTrickPlay={false}
          enableDecoderStats={true}
          notificationInterval={1}
          onState={(state: string) => {
            console.log("StreamBox video state", state);
            if (state === "playing") setPlaying(true);
            if (state === "paused") setPlaying(false);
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
          onAvailableAudioTracks={(tracks) => {
            const available = tracks as AudioTrack[];
            setAudioTracks(available);
            setAudioIndex(index => Math.min(index, Math.max(0, available.length - 1)));
          }}
          onAvailableSubtitleTracks={(tracks) => {
            const available = tracks as SubtitleTrack[];
            setSubtitleTracks(available);
            setSubtitleIndex(-1);
          }}
          onPosition={(seconds: number) => {
            setPosition(seconds);
            props.onPosition?.(seconds);
          }}
          onDuration={(seconds: number) => {
            setDuration(seconds);
            props.onDuration?.(seconds);
            if (!restoredPosition && (props.initialPosition ?? 0) > 5 && seconds > 0) {
              videoRef.seekTo(Math.min(props.initialPosition!, Math.max(0, seconds - 5)));
              restoredPosition = true;
            }
          }}
          audioTrack={selectedAudio()?.Track}
          subtitleTrack={selectedSubtitle()?.TrackName}
          globalCaptionMode={subtitleIndex() < 0 ? "Off" : "On"}
          content={
            <VideoContentNode
              title={props.title}
              url={props.source.url}
              streamformat={streamformat}
              httpHeaders={httpHeaders}
              subtitleTracks={subtitleMetadata}
            />
          }
          control={control()}
        />
        {controlsVisible() ? (
          <group>
            <rectangle width={1920} height={1080} color="0x00000044" />
            <rectangle translation={[0, 760]} width={1920} height={320} color="0x080A12E8" />
            <label translation={[100, 790]} text={props.title} color="0xFFFFFFFF" width={1500} height={54} font="font:LargeBoldSystemFont" />
            <label translation={[100, 858]} text={playing() ? "▶ REPRODUCIENDO" : "Ⅱ EN PAUSA"} color="0xD5D9E5FF" width={520} height={38} />
            <label translation={[100, 912]} text="◀  -10 s        OK  PAUSAR / REANUDAR        +10 s  ▶" color="0xFFFFFFFF" width={1500} height={42} />
            <rectangle translation={[100, 972]} width={1500} height={8} color="0x555A68FF" />
            <rectangle translation={[100, 972]} width={progressWidth()} height={8} color="0xE50914FF" />
            <label translation={[100, 990]} text={formatTime(position())} color="0xD8DCE7FF" width={160} height={34} />
            <label translation={[1390, 990]} text={duration() ? formatTime(duration()) : "--:--"} color="0xD8DCE7FF" width={210} height={34} />
            <label translation={[100, 1030]} text="↑ AJUSTES   ·   ←/→ BUSCAR   ·   BACK SALIR" color="0xAEB6C8FF" width={1100} height={30} />
          </group>
        ) : null}
        {settingsVisible() && controlsVisible() ? (
          <group translation={[1330, 110]}>
            <rectangle width={500} height={570} color="0x101521F2" effect={<effect borderRadius={20} />} />
            <label translation={[34, 26]} text="AJUSTES DE REPRODUCCIÓN" color="0xFFFFFFFF" width={440} height={42} font="font:MediumBoldSystemFont" />
            <label translation={[34, 104]} text={(settingsIndex() === 0 ? "› " : "   ") + "Audio"} color="0xFFFFFFFF" width={430} height={38} />
            <label translation={[62, 148]} text={selectedAudio() ? (selectedAudio()!.Language || "und") + " · " + (selectedAudio()!.Name || selectedAudio()!.Format || "Pista") : "Sin pistas detectadas"} color="0xC6CDDCFF" width={400} height={58} />
            <label translation={[34, 238]} text={(settingsIndex() === 1 ? "› " : "   ") + "Subtítulos"} color="0xFFFFFFFF" width={430} height={38} />
            <label translation={[62, 282]} text={selectedSubtitle() ? selectedSubtitle()!.Description || selectedSubtitle()!.Language : "Desactivados"} color="0xC6CDDCFF" width={400} height={58} />
            <label translation={[34, 372]} text={(settingsIndex() === 2 ? "› " : "   ") + "Calidad de vídeo"} color="0xFFFFFFFF" width={430} height={38} />
            <label translation={[62, 416]} text="Automática · según la fuente y la red" color="0xC6CDDCFF" width={400} height={58} />
            <label translation={[34, 500]} text="↑/↓ elegir · ←/→ cambiar" color="0x9EA8BAFF" width={430} height={34} />
            {notice() ? <label translation={[34, 535]} text={notice()} color="0xF1C987FF" width={430} height={56} /> : null}
          </group>
        ) : null}
        {!controlsVisible() && !playing() ? (
          <group>
            <rectangle width={1920} height={1080} color="0x00000088" />
            <rectangle translation={[0, 0]} width={1920} height={1080} color="0x05070DBB" />
            <poster shaderCompatible uri={props.posterUrl ?? ""} translation={[1120, 330]} width={190} height={285} loadDisplayMode="scaleToFit" visible={!!props.posterUrl} />
            <label translation={[1350, 370]} text="EN PAUSA" color="0xFFFFFFFF" width={430} height={42} font="font:MediumBoldSystemFont" />
            <label translation={[1350, 430]} text={props.title} color="0xFFFFFFFF" width={480} height={100} font="font:LargeBoldSystemFont" />
            <label translation={[1350, 550]} text="Pulsa OK para continuar" color="0xD0D5E0FF" width={450} height={42} />
          </group>
        ) : null}
      </group>
    </KeyHandler>
  );
}
