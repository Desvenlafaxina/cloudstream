import { Show, createSignal, onMount, onCleanup } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { PlayerScreen as NativePlayerScreen } from "../components/player-screen";
import { FocusActionButton } from "../components/FocusActionButton";
import { AppRepository, RokuRegistryStorage } from "../services/storage";
import { isRokuPlayableSource } from "../domain/stream-format";

const repository = new AppRepository(new RokuRegistryStorage());

export function PlayerScreen(props: { item: DemoTitle; onReturn: () => void; initialFocusId: object }) {
  const sources = (props.item.playbackSources ?? []).filter(isRokuPlayableSource);
  const [sourceIndex, setSourceIndex] = createSignal(0);
  const [resumePosition, setResumePosition] = createSignal(0);
  const [progressReady, setProgressReady] = createSignal(false);
  const [playbackStatus, setPlaybackStatus] = createSignal("Conectando con la fuente…");
  const [playbackError, setPlaybackError] = createSignal("");
  const [playbackDiagnostic, setPlaybackDiagnostic] = createSignal("Aún no se ha confirmado la descarga de segmentos.");
  const [stalled, setStalled] = createSignal(false);
  let attemptStarted = false;
  let failedSourceIndex = -1;
  let lastPositionSeconds = 0;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const source = () => sources[sourceIndex()];
  const clearWatchdog = () => {
    if (watchdog !== undefined) clearTimeout(watchdog);
    watchdog = undefined;
  };
  const tryNextSource = (reason: string, force = false) => {
    // A playback error (including an audio-track/decoder failure) is a failed
    // source even if Roku briefly reported "playing". Only natural completion
    // is excluded from fallback because it does not call this handler.
    if ((attemptStarted && !force) || failedSourceIndex === sourceIndex() || sourceIndex() >= sources.length - 1) return false;
    failedSourceIndex = sourceIndex();
    clearWatchdog();
    attemptStarted = false;
    lastPositionSeconds = 0;
    const next = sourceIndex() + 1;
    setSourceIndex(next);
    setStalled(false);
    setPlaybackError("");
    setPlaybackDiagnostic("Falló «" + (sources[next - 1]?.label ?? "fuente anterior") + "»: " + reason.slice(0, 90) + ". Probando «" + (sources[next]?.label ?? "siguiente fuente") + "».");
    setPlaybackStatus("Probando otra fuente…");
    return true;
  };
  const saveProgress = () => {
    const position = Math.max(lastPositionSeconds, resumePosition());
    if (position < 5) return;
    void repository.saveProgress({
      mediaId: props.item.id,
      positionSeconds: position,
      updatedAt: Date.now(),
    }).catch(error => console.warn("Could not save playback progress", error));
  };
  const armWatchdog = () => {
    if (watchdog !== undefined) return;
    watchdog = setTimeout(() => {
      if (tryNextSource("tiempo de espera agotado después de 30 segundos")) return;
      setStalled(true);
      setPlaybackStatus("La fuente no respondió");
      setPlaybackError("La reproducción no comenzó después de 30 segundos.");
      setPlaybackDiagnostic(previous => previous + " · Roku sigue sin iniciar reproducción; no se recibió confirmación de segmentos.");
    }, 30000);
  };
  onCleanup(() => {
    clearWatchdog();
    saveProgress();
  });

  onMount(() => {
    if (source()) armWatchdog();
    void repository.getProgress(props.item.id).then(progress => {
      const savedPosition = progress?.positionSeconds ?? 0;
      setResumePosition(Number.isFinite(savedPosition) && savedPosition >= 0 && savedPosition <= 12 * 60 * 60 ? savedPosition : 0);
      setProgressReady(true);
    }).catch(error => {
      console.warn("Could not load playback progress", error);
      setProgressReady(true);
    });
  });

  return (
    <Show when={progressReady()} fallback={
      <group>
        <rectangle width={1920} height={1080} color="0x101014FF" />
        <label translation={[120, 120]} text="Preparando reproducción..." color="0xFFFFFFFF" width={1200} height={80} />
      </group>
    }>
      <Show when={source()} keyed>
        {(activeSource) => (
          <group>
            <NativePlayerScreen
              source={activeSource}
              title={props.item.title}
              posterUrl={props.item.posterUrl}
              initialPosition={resumePosition()}
              focusId={props.initialFocusId}
              onState={(state: string) => {
                if (state === "buffering") armWatchdog();
                if (state === "playing") {
                  attemptStarted = true;
                  clearWatchdog();
                  setStalled(false);
                  setPlaybackStatus("");
                  setPlaybackError("");
                } else if (state === "error") {
                  clearWatchdog();
                  setPlaybackStatus("No se pudo reproducir");
                } else if (state === "buffering") {
                  setPlaybackStatus("Conectando / cargando…");
                } else if (state === "paused") {
                  clearWatchdog();
                  setPlaybackStatus("");
                }
              }}
              onError={(message: string) => {
                const detail = message || "Roku devolvió un error sin descripción.";
                if (tryNextSource(detail, true)) return;
                clearWatchdog();
                setPlaybackStatus("No se pudo reproducir");
                setPlaybackError(detail);
              }}
              onDiagnostic={(message: string) => { setPlaybackDiagnostic(message); console.log("[STREAMBOX-PLAYBACK]", message); }}
              onPosition={(seconds: number) => { if (Number.isFinite(seconds) && seconds >= 0 && seconds <= 12 * 60 * 60) lastPositionSeconds = seconds; }}
              onExit={() => { clearWatchdog(); saveProgress(); props.onReturn(); }}
            />
            <group translation={[70, 870]}>
              {playbackStatus() ? <label text={playbackStatus()} color="0xFFFFFFFF" width={1500} height={42} /> : null}
              {playbackError() ? <label translation={[0, 48]} text={playbackError()} color="0xFFB0A8FF" width={1700} height={76} /> : null}
              {playbackError() ? <label translation={[0, 92]} text={playbackDiagnostic().slice(0, 220)} color="0xFFD28AFF" width={1700} height={64} /> : null}
              {stalled() || playbackError() ? (
                <group translation={[0, 132]}>
                  <FocusActionButton label="VOLVER A LA PELÍCULA" focusId={props.initialFocusId} onSelect={() => { clearWatchdog(); props.onReturn(); }} width={560} />
                </group>
              ) : null}
            </group>
          </group>
        )}
      </Show>
      {!source() ? (
        <group>
          <rectangle width={1920} height={1080} color="0x101014FF" />
          <label translation={[120, 120]} text="Fuente no disponible" color="0xFFFFFFFF" width={1200} height={80} />
          <FocusActionButton label="VOLVER" focusId={props.initialFocusId} onSelect={props.onReturn} />
        </group>
      ) : null}
    </Show>
  );
}
