"use client";

// Voice calls, video calls and voice notes between two friends in a private Chamber room.
// The call itself is peer to peer (WebRTC): sound and video go straight between the two players and are
// never stored. The private room's live channel only carries the short setup messages.
// Voice notes travel through that same live channel in small pieces and are never saved anywhere.

import { useCallback, useEffect, useRef, useState } from "react";

export type CallPhase = "idle" | "ringing-out" | "ringing-in" | "connecting" | "live";
type Emit = (event: string, data: Record<string, unknown>) => void;

const ICE_SERVERS: RTCIceServer[] = [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
const RING_MS = 35_000;

export const callSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof RTCPeerConnection !== "undefined";

export function useCall(emit: Emit, onNote: (text: string) => void) {
  const [phase, setPhase] = useState<CallPhase>("idle");
  const [video, setVideo] = useState(false);
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const pc = useRef<RTCPeerConnection | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const videoRef = useRef(video);
  videoRef.current = video;
  const emitRef = useRef(emit);
  emitRef.current = emit;
  const noteRef = useRef(onNote);
  noteRef.current = onNote;

  const cleanup = useCallback(() => {
    if (ringTimer.current) clearTimeout(ringTimer.current);
    ringTimer.current = null;
    pc.current?.close();
    pc.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    pendingIce.current = [];
    setLocal(null);
    setRemote(null);
    setMuted(false);
    setCamOff(false);
    setPhase("idle");
  }, []);

  const getMedia = async (wantVideo: boolean) => {
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: wantVideo ? { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" } : false,
      });
    } catch (e) {
      // no camera (or it was refused): fall back to a voice call rather than failing
      if (!wantVideo) throw e;
      s = await navigator.mediaDevices.getUserMedia({ audio: true });
      setCamOff(true);
    }
    stream.current = s;
    setLocal(s);
    return s;
  };

  const makePc = (s: MediaStream) => {
    const p = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    s.getTracks().forEach((t) => p.addTrack(t, s));
    p.onicecandidate = (e) => {
      if (e.candidate) emitRef.current("call-ice", { c: e.candidate.toJSON() });
    };
    p.ontrack = (e) => setRemote(e.streams[0] ?? new MediaStream([e.track]));
    p.onconnectionstatechange = () => {
      if (pc.current !== p) return;
      if (p.connectionState === "connected") setPhase("live");
      else if (p.connectionState === "failed") {
        noteRef.current("The call couldn't connect. A school or work network may be blocking calls; try another Wi-Fi or mobile data.");
        emitRef.current("call-end", {});
        cleanup();
      }
    };
    pc.current = p;
    return p;
  };

  const flushIce = async () => {
    const p = pc.current;
    if (!p) return;
    for (const c of pendingIce.current.splice(0)) await p.addIceCandidate(c).catch(() => undefined);
  };

  const mediaError = (e: unknown) => {
    const name = (e as { name?: string })?.name;
    noteRef.current(name === "NotAllowedError" ? "Please allow the microphone (and camera for video) in your browser to call." : "Couldn't open your microphone or camera.");
  };

  /** Ring the friend. */
  const start = async (wantVideo: boolean) => {
    if (phaseRef.current !== "idle") return;
    if (!callSupported()) return noteRef.current("This browser can't make calls. Try Chrome, Edge, Firefox or Safari.");
    setVideo(wantVideo);
    setPhase("ringing-out");
    try {
      await getMedia(wantVideo);
    } catch (e) {
      cleanup();
      return mediaError(e);
    }
    emitRef.current("call-ring", { video: wantVideo });
    ringTimer.current = setTimeout(() => {
      if (phaseRef.current !== "ringing-out") return;
      emitRef.current("call-end", {});
      noteRef.current("No answer. Try again in a bit.");
      cleanup();
    }, RING_MS);
  };

  const accept = async () => {
    if (phaseRef.current !== "ringing-in") return;
    if (ringTimer.current) clearTimeout(ringTimer.current);
    setPhase("connecting");
    try {
      await getMedia(videoRef.current);
    } catch (e) {
      emitRef.current("call-decline", {});
      cleanup();
      return mediaError(e);
    }
    emitRef.current("call-accept", {});
  };

  const decline = () => {
    emitRef.current("call-decline", {});
    cleanup();
  };

  const hangUp = () => {
    emitRef.current("call-end", {});
    cleanup();
  };

  const toggleMute = () => {
    const s = stream.current;
    if (!s) return;
    const next = !muted;
    s.getAudioTracks().forEach((t) => (t.enabled = !next));
    setMuted(next);
  };

  const toggleCam = () => {
    const s = stream.current;
    if (!s || s.getVideoTracks().length === 0) return;
    const next = !camOff;
    s.getVideoTracks().forEach((t) => (t.enabled = !next));
    setCamOff(next);
  };

  /** Call messages from the friend, passed in from the room's live channel. */
  const onSignal = useCallback(
    async (event: string, data: Record<string, unknown>) => {
      const ph = phaseRef.current;
      switch (event) {
        case "call-ring":
          if (ph !== "idle") return emitRef.current("call-busy", {});
          setVideo(!!data.video);
          setPhase("ringing-in");
          if (ringTimer.current) clearTimeout(ringTimer.current);
          ringTimer.current = setTimeout(() => phaseRef.current === "ringing-in" && cleanup(), RING_MS + 2000);
          return;
        case "call-accept": {
          if (ph !== "ringing-out" || !stream.current) return;
          if (ringTimer.current) clearTimeout(ringTimer.current);
          setPhase("connecting");
          const p = makePc(stream.current);
          const offer = await p.createOffer();
          await p.setLocalDescription(offer);
          emitRef.current("call-offer", { type: offer.type, sdp: offer.sdp });
          return;
        }
        case "call-offer": {
          if (ph !== "connecting" || !stream.current) return;
          const p = makePc(stream.current);
          await p.setRemoteDescription({ type: "offer", sdp: String(data.sdp) });
          await flushIce();
          const answer = await p.createAnswer();
          await p.setLocalDescription(answer);
          emitRef.current("call-answer", { type: answer.type, sdp: answer.sdp });
          return;
        }
        case "call-answer": {
          const p = pc.current;
          if (!p || p.signalingState !== "have-local-offer") return;
          await p.setRemoteDescription({ type: "answer", sdp: String(data.sdp) });
          await flushIce();
          return;
        }
        case "call-ice": {
          const c = data.c as RTCIceCandidateInit | undefined;
          if (!c) return;
          const p = pc.current;
          if (p?.remoteDescription) await p.addIceCandidate(c).catch(() => undefined);
          else pendingIce.current.push(c);
          return;
        }
        case "call-decline":
          if (ph === "idle") return;
          noteRef.current("Your friend can't take the call right now.");
          return cleanup();
        case "call-busy":
          if (ph === "idle") return;
          noteRef.current("Your friend is already in a call.");
          return cleanup();
        case "call-end":
          if (ph === "idle") return;
          noteRef.current(ph === "ringing-in" ? "Missed call." : "Call ended.");
          return cleanup();
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleanup],
  );

  // leaving the room hangs up
  useEffect(
    () => () => {
      if (phaseRef.current !== "idle") emitRef.current("call-end", {});
      cleanup();
    },
    [cleanup],
  );

  return { phase, video, muted, camOff, local, remote, start, accept, decline, hangUp, toggleMute, toggleCam, onSignal };
}

export type CallApi = ReturnType<typeof useCall>;

function MediaView({ stream, mirror, muted, className, audioOnly }: { stream: MediaStream | null; mirror?: boolean; muted?: boolean; className?: string; audioOnly?: boolean }) {
  const ref = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) el.play().catch(() => undefined);
  }, [stream]);
  if (audioOnly) return <audio ref={ref} autoPlay muted={muted} />;
  return <video ref={ref} autoPlay playsInline muted={muted} className={`${className ?? ""} ${mirror ? "-scale-x-100" : ""} bg-black object-cover`} />;
}

/** The call window, plus the "incoming call" box. */
export function CallPanel({ call, friendName }: { call: CallApi; friendName: string }) {
  const { phase, video, muted, camOff, local, remote } = call;
  const [big, setBig] = useState(true);
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (phase !== "live") return setSecs(0);
    const id = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  if (phase === "idle") return null;

  if (phase === "ringing-in")
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-3" role="alertdialog" aria-modal="true" aria-label={`${friendName} is calling`}>
        <div className="pixel-panel w-full max-w-xs space-y-3 p-4 text-center">
          <p className="animate-pulse text-4xl" aria-hidden>
            {video ? "📹" : "📞"}
          </p>
          <p className="font-pixel text-lg">{friendName}</p>
          <p className="text-sm">is {video ? "video" : "voice"} calling you</p>
          <div className="flex justify-center gap-2">
            <button className="pixel-btn pixel-btn-primary" onClick={call.accept} autoFocus>
              ✔ Answer
            </button>
            <button className="pixel-btn" onClick={call.decline}>
              ✕ Decline
            </button>
          </div>
        </div>
      </div>
    );

  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  const status = phase === "ringing-out" ? "Ringing..." : phase === "connecting" ? "Connecting..." : time;
  const showVideo = video && big;

  return (
    <div
      className={`absolute z-40 border-4 border-black bg-[#2a1e3c] text-white shadow-[4px_4px_0_#000] ${showVideo ? "inset-x-2 top-16 mx-auto max-w-lg" : "right-2 top-16 w-[min(92vw,260px)]"}`}
      role="region"
      aria-label={`${video ? "Video" : "Voice"} call with ${friendName}`}
    >
      {/* the friend's sound always plays, even with the video hidden */}
      {(!video || !big) && <MediaView stream={remote} audioOnly />}
      {showVideo && (
        <div className="relative aspect-[4/3] w-full bg-black">
          <MediaView stream={remote} className="h-full w-full" />
          {!remote && <p className="absolute inset-0 flex items-center justify-center font-pixel text-sm">{status}</p>}
          <div className="absolute bottom-2 right-2 w-1/4 border-2 border-white">
            {camOff ? <div className="flex aspect-[4/3] items-center justify-center bg-black text-xl">🙈</div> : <MediaView stream={local} muted mirror className="aspect-[4/3] w-full" />}
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 p-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-pixel text-sm">
            {video ? "📹" : "📞"} {friendName}
          </p>
          <p className="text-xs text-white/80" aria-live="polite">
            {status}
          </p>
        </div>
        <button className="h-10 w-10 border-2 border-black bg-white text-lg text-black" onClick={call.toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute" : "Mute"}>
          {muted ? "🔇" : "🎤"}
        </button>
        {video && (
          <>
            <button className="h-10 w-10 border-2 border-black bg-white text-lg text-black" onClick={call.toggleCam} aria-pressed={camOff} aria-label={camOff ? "Turn camera on" : "Turn camera off"} title={camOff ? "Camera on" : "Camera off"}>
              {camOff ? "🚫" : "📷"}
            </button>
            <button className="h-10 w-10 border-2 border-black bg-white text-lg text-black" onClick={() => setBig((b) => !b)} aria-label={big ? "Make the video small" : "Show the video"} title={big ? "Shrink" : "Expand"}>
              {big ? "➖" : "⬜"}
            </button>
          </>
        )}
        <button className="h-10 border-2 border-black bg-[#d82800] px-3 font-pixel text-sm text-white" onClick={call.hangUp} aria-label="Hang up">
          Hang up
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ voice notes ------------------------------ */

const NOTE_MAX_SECS = 30;
const CHUNK = 48_000; // characters of base64 per live message, well under the channel's size limit

function pickMime() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const m of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus", "audio/webm"]) if (MediaRecorder.isTypeSupported(m)) return m;
  return "";
}

export const voiceNotesSupported = () => typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && pickMime() !== null;

/** Records a short voice note and sends it to the friend in pieces. */
export function useVoiceNote(emit: Emit, onSent: (url: string, secs: number) => void, onNote: (text: string) => void) {
  const [recording, setRecording] = useState(false);
  const [secs, setSecs] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const started = useRef(0);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTracks = () => rec.current?.stream.getTracks().forEach((t) => t.stop());

  const start = async () => {
    if (recording) return;
    if (!voiceNotesSupported()) return onNote("This browser can't record voice notes.");
    let s: MediaStream;
    try {
      s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return onNote("Please allow the microphone in your browser to record a voice note.");
    }
    const mime = pickMime() || undefined;
    const r = new MediaRecorder(s, { mimeType: mime, audioBitsPerSecond: 24_000 });
    const parts: Blob[] = [];
    cancelled.current = false;
    r.ondataavailable = (e) => e.data.size && parts.push(e.data);
    r.onstop = async () => {
      if (tick.current) clearInterval(tick.current);
      s.getTracks().forEach((t) => t.stop());
      setRecording(false);
      const length = Math.max(1, Math.round((Date.now() - started.current) / 1000));
      if (cancelled.current || parts.length === 0) return;
      const blob = new Blob(parts, { type: r.mimeType || mime || "audio/webm" });
      const data = await blobToBase64(blob);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const n = Math.ceil(data.length / CHUNK);
      for (let i = 0; i < n; i++) emit("vn", { id, i, n, mime: blob.type, secs: length, d: data.slice(i * CHUNK, (i + 1) * CHUNK) });
      onSent(URL.createObjectURL(blob), length);
    };
    rec.current = r;
    started.current = Date.now();
    setSecs(0);
    setRecording(true);
    r.start();
    tick.current = setInterval(() => {
      const t = Math.floor((Date.now() - started.current) / 1000);
      setSecs(t);
      if (t >= NOTE_MAX_SECS && r.state === "recording") r.stop();
    }, 250);
  };

  const send = () => rec.current?.state === "recording" && rec.current.stop();
  const cancel = () => {
    cancelled.current = true;
    if (rec.current?.state === "recording") rec.current.stop();
  };

  useEffect(
    () => () => {
      cancelled.current = true;
      if (tick.current) clearInterval(tick.current);
      if (rec.current?.state === "recording") rec.current.stop();
      stopTracks();
    },
    [],
  );

  return { recording, secs, max: NOTE_MAX_SECS, start, send, cancel };
}

/** Puts a friend's voice note back together from its pieces. */
export function useVoiceNoteInbox(onNote: (url: string, secs: number, from: string) => void) {
  const parts = useRef(new Map<string, { got: string[]; count: number; at: number }>());
  return useCallback(
    (data: Record<string, unknown>, from: string) => {
      const id = `${from}:${String(data.id)}`;
      const n = Math.min(40, Number(data.n) || 0);
      const i = Number(data.i);
      if (!n || !(i >= 0 && i < n) || typeof data.d !== "string") return;
      const now = Date.now();
      for (const [k, v] of parts.current) if (now - v.at > 60_000) parts.current.delete(k);
      const entry = parts.current.get(id) ?? { got: new Array<string>(n), count: 0, at: now };
      if (entry.got[i] === undefined) entry.count++;
      entry.got[i] = data.d;
      parts.current.set(id, entry);
      if (entry.count < n) return;
      parts.current.delete(id);
      const mime = /^audio\/[\w.+-]+(;\s*codecs=[\w.]+)?$/.test(String(data.mime)) ? String(data.mime) : "audio/webm";
      try {
        const blob = base64ToBlob(entry.got.join(""), mime);
        onNote(URL.createObjectURL(blob), Math.min(NOTE_MAX_SECS + 2, Number(data.secs) || 0), from);
      } catch {
        /* a broken note is dropped */
      }
    },
    [onNote],
  );
}

function blobToBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

function base64ToBlob(b64: string, mime: string) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
