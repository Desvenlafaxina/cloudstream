import type { PlaybackSource } from "../domain/media";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";

export type PlaybackStatus = "idle" | "loading" | "playing" | "paused" | "finished" | "error";

export interface PlaybackSnapshot {
  status: PlaybackStatus;
  source?: PlaybackSource;
  error?: string;
  positionSeconds: number;
  durationSeconds?: number;
}

/** State machine shared by the detail screen, native Video node and history. */
export class PlaybackSession {
  private snapshot: PlaybackSnapshot = { status: "idle", positionSeconds: 0 };
  private readonly listeners = new Set<(state: PlaybackSnapshot) => void>();

  get state(): PlaybackSnapshot {
    return this.snapshot;
  }

  subscribe(listener: (state: PlaybackSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => this.listeners.delete(listener);
  }

  private update(patch: Partial<PlaybackSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...patch };
    for (const listener of this.listeners) listener(this.snapshot);
  }

  load(source: PlaybackSource): void {
    const errors = validatePlaybackSource(source);
    if (errors.length) {
      this.update({ status: "error", source, error: errors.join(" "), positionSeconds: 0 });
      return;
    }
    this.update({ status: "loading", source, error: undefined, positionSeconds: 0, durationSeconds: undefined });
  }

  onNativeState(state: string): void {
    const normalized = state.toLowerCase();
    if (normalized === "playing") this.update({ status: "playing" });
    else if (normalized === "paused") this.update({ status: "paused" });
    else if (normalized === "finished") this.update({ status: "finished" });
    else if (normalized === "error") this.update({ status: "error", error: "Roku no pudo reproducir esta fuente." });
    else if (normalized === "buffering") this.update({ status: "loading" });
  }

  onNativeError(message: string): void {
    this.update({ status: "error", error: message || "Error de reproducción." });
  }

  onPosition(positionSeconds: number, durationSeconds?: number): void {
    this.update({
      positionSeconds: Math.max(0, positionSeconds),
      durationSeconds: durationSeconds && durationSeconds > 0 ? durationSeconds : undefined,
    });
  }

  get streamFormat() {
    return this.snapshot.source ? inferStreamFormat(this.snapshot.source) : undefined;
  }

  reset(): void {
    this.update({ status: "idle", source: undefined, error: undefined, positionSeconds: 0, durationSeconds: undefined });
  }
}
