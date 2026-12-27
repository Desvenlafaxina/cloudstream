import { Show, createSignal, onMount, onCleanup } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { PlayerScreen as NativePlayerScreen } from "../components/player-screen";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const repository = new AppRepository(new RokuRegistryStorage());

export function PlayerScreen(props: { item: DemoTitle; onReturn: () => void; initialFocusId: object }) {
  const source = props.item.playbackSources?.[0];
  const [resumePosition, setResumePosition] = createSignal(0);
  const [progressReady, setProgressReady] = createSignal(false);
  const [playbackStatus, setPlaybackStatus] = createSignal("Conectando con la fuente…");
  const [playbackError, setPlaybackError] = createSignal("");
  let lastPositionSeconds = 0;
  const saveProgress = () => {
    const position = Math.max(lastPositionSeconds, resumePosition());
    if (position < 5) return;
    void repository.saveProgress({
      mediaId: props.item.id,
      positionSeconds: position,
      updatedAt: Date.now(),
    }).catch(error => console.warn("Could not save playback progress", error));
  };
  onCleanup(() => { saveProgress(); });

  onMount(() => {
    void repository.getProgress(props.item.id).then(progress => {
      setResumePosition(progress?.positionSeconds ?? 0);
      setProgressReady(true);
    }).catch(error => {
      console.warn("Could not load playback progress", error);
      setProgressReady(true);
    });
  });

  return (
    <Show
      when={progressReady()}
      fallback={
        <group>
          <rectangle width={1920} height={1080} color="0x101014FF" />
          <label translation={[120, 120]} text="Preparando reproducción..." color="0xFFFFFFFF" width={1200} height={80} />
        </group>
      }
    >
      {source ? (
        <group>
          <NativePlayerScreen
            source={source}
            title={props.item.title}
            initialPosition={resumePosition()}
            onState={(state: string) => {
              setPlaybackStatus(state === "playing" ? "" : state === "buffering" ? "Cargando…" : state);
              if (state === "playing") setPlaybackError("");
            }}
            onError={(message: string) => {
              setPlaybackStatus("No se pudo reproducir");
              setPlaybackError(message || "Roku devolvió un error sin descripción.");
            }}
            onPosition={(seconds: number) => { lastPositionSeconds = seconds; }}
            onExit={() => { saveProgress(); props.onReturn(); }}
          />
          <group translation={[70, 940]}>
            {playbackStatus() ? <label text={playbackStatus()} color="0xFFFFFFFF" width={1100} height={42} /> : null}
            {playbackError() ? <label translation={[0, 42]} text={playbackError()} color="0xFFB0A8FF" width={1600} height={54} /> : null}
          </group>
        </group>
      ) : (
        <group>
          <rectangle width={1920} height={1080} color="0x101014FF" />
          <label translation={[120, 120]} text="Fuente no disponible" color="0xFFFFFFFF" width={1200} height={80} />
        </group>
      )}
    </Show>
  );
}
