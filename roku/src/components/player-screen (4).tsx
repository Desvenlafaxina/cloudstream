import { KeyHandler, VideoContentNode, type VideoRef } from "@roku-sdk/components";
import { createSignal, onCleanup, onMount } from "@roku-sdk/solid";
import { useFocusable } from "@roku-sdk/navigation";
import { inferStreamFormat, validatePlaybackSource } from "../domain/stream-format";
import type { PlaybackSource } from "../domain/media";

const MAX_VOD_SECONDS = 12 * 60 * 60;
const REMOTE_KEYS = ["back", "play", "playonly", "pause", "OK", "options", "left", "right", "down", "rewind", "fastforward"] as const;

function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds || 0)), h = Math.floor(s / 3600);
  const two = (n: number) => String(n).padStart(2, "0");
  return (h ? h + ":" : "") + two(Math.floor(s / 60) % 60) + ":" + two(s % 60);
}

async function sbProbe(url: string, headers: Record<string, string>) {
  const abs = (u: string, base: string): string => /^https?:/i.test(u) ? u : u.startsWith("//") ? "https:" + u : u.startsWith("/") ? base.match(/^https?:\/\/[^/]+/i)![0] + u : base.split("?")[0].replace(/[^/]*$/, "") + u;
  const get = async (u: string, extra?: Record<string, string>) => { const r = await fetch(u, { headers: Object.assign({}, headers, extra) }); if (!r.ok) throw new Error("HTTP " + r.status); return r; };
  let text = await (await get(url)).text(), base = url, info = "";
  if (text.includes("#EXT-X-STREAM-INF")) {
    const lines = text.split("\n").map(l => l.trim()), i = lines.findIndex(l => l.startsWith("#EXT-X-STREAM-INF"));
    info = "cod=" + ((text.match(/CODECS="([^"]+)"/) || [])[1] || "?") + " audioAparte=" + lines.filter(l => l.startsWith("#EXT-X-MEDIA:") && l.includes("TYPE=AUDIO")).length;
    base = abs(lines.slice(i + 1).find(l => l && l[0] !== "#")!, url);
    text = await (await get(base)).text();
  }
  const total = [...text.matchAll(/#EXTINF:([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
  const live = !text.includes("#EXT-X-ENDLIST");
  info += " total=" + Math.round(total) + "s cortes=" + (text.match(/#EXT-X-DISCONTINUITY\s/g) || []).length + (live ? " EN VIVO" : "");
  let seg = "";
  try {
    if (/#EXT-X-KEY:METHOD=(?!NONE)/.test(text)) seg = "segmentos cifrados";
    else {
      const first = text.split("\n").map(l => l.trim()).find(l => l && l[0] !== "#");
      const b = new Uint8Array(await (await get(abs(first!, base), { Range: "bytes=0-131071" })).arrayBuffer());
      let s = 0;
      while (s < b.length - 376 && !(b[s] === 71 && b[s + 188] === 71 && b[s + 376] === 71)) s++;
      if (s >= b.length - 376) {
        const map = (text.match(/#EXT-X-MAP:[^\n]*URI="([^"]+)"/) || [])[1];
        const d = map ? new Uint8Array(await (await get(abs(map, base))).arrayBuffer()) : b;
        let raw = "";
        for (let i = 0; i < Math.min(d.length, 200000); i++) raw += String.fromCharCode(d[i]);
        const kinds: any[] = [];
        for (let i = raw.indexOf("hdlr"); i >= 0; i = raw.indexOf("hdlr", i + 4)) kinds.push(raw.slice(i + 12, i + 16));
        const codecs = ["avc1", "avc3", "hvc1", "hev1", "av01", "vp09", "mp4a", "Opus", "fLaC", "ac-3", "ec-3"].filter(c => raw.includes(c));
        seg = "MP4" + (map ? "" : " sin MAP") + " pistas=" + (kinds.join("+") || "?") + " códecs=" + (codecs.join("+") || "?");
      }
      else {
        const names: Record<number, string> = { 3: "MP3", 4: "MP3", 15: "AAC", 17: "AAC-LATM", 27: "H264", 36: "H265", 129: "AC3", 135: "EAC3", 6: "privado" };
        let pmt = -1; const found: string[] = [];
        for (let p = s; p + 188 <= b.length && !found.length; p += 188) {
          const pid = ((b[p + 1] & 31) << 8) | b[p + 2];
          if (!(b[p + 1] & 64)) continue;
          let o = p + 4 + ((b[p + 3] & 32) ? b[p + 4] + 1 : 0); o += b[o] + 1;
          if (pid === 0) pmt = ((b[o + 10] & 31) << 8) | b[o + 11];
          else if (pid === pmt) {
            const end = Math.min(o + 3 + (((b[o + 1] & 15) << 8) | b[o + 2]) - 4, p + 188);
            for (let q = o + 12 + (((b[o + 10] & 15) << 8) | b[o + 11]); q + 5 <= end; q += 5 + (((b[q + 3] & 15) << 8) | b[q + 4])) found.push(names[b[q]] || "tipo" + b[q]);
          }
        }
        seg = "TS" + (s ? " con " + s + " bytes extra delante" : "") + " pistas=" + (found.join("+") || "?");
      }
    }
  } catch (e: any) { seg = "segmento no legible: " + e.message; }
  return { text: info.trim() + " | " + seg, total, live };
}

function sbServers(html: string) {
  const s = (html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) || []).find(x => x.includes("embeds:")) || "";
  const list = (a: string) => [...new Set([...a.matchAll(/server\s*:\s*"([^"]*)"\s*,\s*url\s*:\s*"([^"]*)"/g)].map(m => m[1] + " (" + ((m[2].replace(/\\\//g, "/").match(/^https?:\/\/(?:www\.)?([^/]+)/) || [])[1] || "?") + ")"))].join(", ") || "ninguno";
  const parts = (s.split("embeds:")[1] || "").split("downloads:");
  return "Ver: " + list(parts[0] || "") + " | Descargas: " + list(parts[1] || "");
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
  let restored = false, started = false, alive = true, last = 0, step = 30;
  let tracks: Array<{ Track: string; Language?: string; Format?: string }> = [];
  let activeTrack = "";
  let info: Awaited<ReturnType<typeof sbProbe>> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const [state, setState] = createSignal("buffering");
  const [visible, setVisible] = createSignal(true);
  const [position, setPosition] = createSignal(0);
  const [duration, setDuration] = createSignal(0);
  const [audio, setAudio] = createSignal("Audio: esperando datos de Roku");
  const [manifest, setManifest] = createSignal("Manifiesto: sin analizar");
  const [servers, setServers] = createSignal("Servidores: consultando");
  const [selectedTrack, setSelectedTrack] = createSignal<string | undefined>(undefined);
  // El foco virtual va al KeyHandler, nunca al nodo Video.
  const { ref: focusRef } = useFocusable({ focusId: props.focusId, onKey: {} });
  const log = (message: string) => { console.log("[SB-AUDIO] " + message); props.onDiagnostic?.(message); };
  const seek = (delta: number) => {
    if (!videoRef) return;
    const total = duration();
    if (!(total > 0) || (format === "hls" && (!info || info.live || (info.total && Math.abs(total - info.total) > Math.max(30, info.total * 0.05))))) {
      setManifest((info ? info.text : manifest()) + " · salto bloqueado, duración no fiable: " + Math.round(total) + "s");
      return;
    }
    const target = Math.max(0, Math.min(total - 15, position() + delta));
    videoRef.seekTo(target);
    setPosition(target);
  };
  const onRemoteKey = ({ key, press }: { key: string; press: boolean }) => {
    if (!press || !videoRef) return;
    log("MANDO: " + key);
    if (key === "back") { videoRef.stop(); props.onExit?.(); return; }
    if (key === "OK" || key === "options") { setVisible(v => !v); return; }
    setVisible(true);
    if (key === "play") {
      if (state() === "paused") videoRef.resume();
      else if (state() === "finished") videoRef.play();
      else videoRef.pause();
    } else if (key === "playonly") videoRef.resume();
    else if (key === "pause") videoRef.pause();
    else if (key === "left") seek(-10);
    else if (key === "right") seek(10);
    else if (key === "rewind" || key === "fastforward") {
      const now = Date.now();
      step = now - last < 1500 ? Math.min(step * 2, 240) : 30;
      last = now;
      seek(key === "rewind" ? -step : step);
    } else if (key === "down" && tracks.length > 1) {
      const next = tracks[(tracks.findIndex(t => t.Track === activeTrack) + 1) % tracks.length];
      setSelectedTrack(next.Track);
    }
  };
  const format = inferStreamFormat(props.source);
  const httpHeaders = Object.entries(props.source.headers ?? {}).map(([n, v]) => `${n}:${v}`);
  const subtitleTracks = (props.source.subtitles ?? []).map(t => ({ Language: t.language ?? "und", Description: t.label, TrackName: t.url }));

  onMount(() => {
    if (!videoRef) { props.onError?.("Roku no creó el reproductor."); return; }
    videoRef.play();
    const page = props.source.headers?.Referer;
    if(/animeav1/.test(page||""))fetch(page,{headers:{"User-Agent":"Mozilla/5.0",Referer:"https://animeav1.com/"}}).then(r=>r.text()).then(h=>{if(alive)setServers(sbServers(h))}).catch(x=>{if(alive)setServers("Servidores: "+x.message)});
    if (format !== "hls") return;
    sbProbe(props.source.url, props.source.headers ?? {})
      .then(result => { if (alive) { info = result; setManifest(result.text); log(result.text); } })
      .catch(error => { if (alive) setManifest("No se pudo analizar: " + error.message); });
  });
  onCleanup(() => { alive = false; clearTimeout(timer); videoRef?.stop(); });

  return (
    <KeyHandler ref={focusRef} keys={[...REMOTE_KEYS]} onKeyEvent={onRemoteKey} gainFocus>
      <group>
        <video
          ref={(node: unknown) => { if (node) videoRef = node as VideoRef; }}
          focusable={false} width={1920} height={1080} mute={false}
          enableUI={false} enableTrickPlay={false} enableDecoderStats={true} notificationInterval={1}
          audioTrack={selectedTrack()}
          onState={(value: string) => {
            setState(value); log("ESTADO: " + value); props.onState?.(value);
            if (value === "playing") {
              started = true;
              timer ??= setTimeout(() => { if (audio().includes("esperando")) setAudio("Audio: Roku no informó formato ni pista en 8 s"); }, 8000);
            }
            if (value === "error") props.onError?.("Roku no pudo reproducir esta fuente.");
            if (value === "finished" && !started) props.onError?.("La fuente terminó antes de iniciar.");
          }}
          onAudioFormat={(value: string) => { if (value) { setAudio("Audio: formato " + value); log(audio()); } }}
          onAvailableAudioTracks={(value: typeof tracks) => {
            tracks = value ?? [];
            log("PISTAS: " + JSON.stringify(tracks));
            if (tracks.length) setAudio("Audio: " + tracks.length + " pista(s) " + tracks.map(t => t.Format || t.Language || t.Track).join(", "));
            else if (started) setAudio("Audio: Roku no detecta pistas");
          }}
          onCurrentAudioTrack={(value: string) => { activeTrack = value; log("PISTA ACTIVA: " + value); }}
          onErrorMsg={(message: string) => { if (message) props.onError?.(message); }}
          onErrorInfo={(info: unknown) => log("ERROR ROKU: " + JSON.stringify(info))}
          onDecoderStats={(info: unknown) => log("DECODIFICADOR: " + JSON.stringify(info))}
          onPosition={(value: number) => { if (value >= 0 && value <= MAX_VOD_SECONDS) { setPosition(value); props.onPosition?.(value); } }}
          onDuration={(value: number) => {
            if (!(value > 0 && value <= MAX_VOD_SECONDS)) return;
            setDuration(value); props.onDuration?.(value);
            const resume = props.initialPosition ?? 0;
            if (format !== "hls" && !restored && resume > 5 && resume < value - 5) { videoRef?.seekTo(resume); restored = true; }
          }}
          content={<VideoContentNode title={props.title} url={props.source.url} httpCertificatesFile="common:/certs/ca-bundle.crt" streamformat={format} httpHeaders={httpHeaders} subtitleTracks={subtitleTracks} />}
        />
        {visible() ? (
          <group translation={[0, 780]}>
            <rectangle width={1920} height={300} color="0x07131BE8" />
            <label translation={[70, 16]} width={1780} height={36} color="0xFFFFFFFF" text={(state() === "paused" ? "PAUSADO" : state() === "playing" ? "REPRODUCIENDO" : "CARGANDO") + "   " + clock(position()) + " / " + clock(duration()) + "   ·   " + props.title} />
            <label translation={[70, 62]} width={1780} height={36} color="0xD5E8EFFF" text="PLAY: pausa   IZQ/DER: 10 s   REW/FF: 30 s o más   OK: ocultar   ABAJO: cambiar audio   ATRÁS: salir" />
            <label translation={[70, 112]} width={1780} height={36} color="0x9CE8C8FF" text={audio()} />
            <label translation={[70, 160]} width={1780} height={60} wrap={true} color="0x9CE8C8FF" text={manifest()} />
            <label translation={[70, 220]} width={1780} height={70} wrap={true} color="0xFFD28AFF" text={servers()} />
          </group>
        ) : null}
      </group>
    </KeyHandler>
  );
}
