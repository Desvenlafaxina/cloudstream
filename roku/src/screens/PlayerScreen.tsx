import { createSignal, onMount } from "@roku-sdk/solid";
import type { DemoTitle } from "../domain/demo-catalog";
import { FocusActionButton } from "../components/FocusActionButton";
import { PlayerScreen as NativePlayerScreen } from "../components/player-screen";
import { AppRepository, RokuRegistryStorage } from "../services/storage";

const repository = new AppRepository(new RokuRegistryStorage());

export function PlayerScreen(props: { item: DemoTitle; onReturn: () => void; initialFocusId: object }) {
  const source = props.item.playbackSources?.[0];
  const [resumePosition, setResumePosition] = createSignal(0);
  const [progressReady, setProgressReady] = createSignal(false);
  let lastPositionSeconds = 0;
  const saveProgress = () => {
    if (lastPositionSeconds < 5) return;
    void repository.saveProgress({
      mediaId: props.item.id,
      positionSeconds: lastPositionSeconds,
      updatedAt: Date.now(),
    }).catch(error => console.warn("Could not save playback progress", error));
  };
  onMount(() => {
    void repository.getProgress(props.item.id).then(progress => {
      setResumePosition(progress?.positionSeconds ?? 0);
      setProgressReady(true);
    }).catch(error => {
      console.warn("Could not load playback progress", error);
      setProgressReady(true);
    });
  });

  if (!source) {
    return (
      <group>
        <label text="Fuente no disponible" color="0xFFFFFFFF" width={1300} height={58} font="font:LargeBoldSystemFont" />
        <label translation={[0, 92]} text="Este contenido no tiene un enlace de reproducción autorizado." color="0xD0D0D8FF" width={1300} height={80} />
        <group translation={[0, 220]}>
          <FocusActionButton label="Volver a la ficha" focusId={props.initialFocusId} onSelect={props.onReturn} />
        </group>
      </group>
    );
  }
  if (!progressReady()) {
    return <label text="Preparando reproducción..." color="0xFFFFFFFF" width={1000} height={80} />;
  }
  return (
    <NativePlayerScreen
      source={source}
      title={props.item.title}
      initialPosition={resumePosition()}
      onPosition={(seconds: number) => { lastPositionSeconds = seconds; saveProgress(); }}
      onExit={() => { saveProgress(); props.onReturn(); }}
    />
  );
}
