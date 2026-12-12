import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useChat,
  useIsSpeaking,
  useLocalParticipant,
  useParticipants,
  useTracks,
} from "@livekit/components-react";
import type { TrackReferenceOrPlaceholder } from "@livekit/components-react";
import { Track } from "livekit-client";
import {
  Check,
  Copy,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MonitorX,
  PhoneOff,
  Send,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import Button from "../components/Button";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { JoinInfo, Meeting } from "../lib/api";

type Panel = "chat" | "participants" | null;

function getInitials(name: string): string {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?"
  );
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function gridClass(count: number): string {
  if (count <= 1) return "grid-cols-1 max-w-3xl";
  if (count <= 4) return "grid-cols-1 sm:grid-cols-2 max-w-5xl";
  return "grid-cols-2 lg:grid-cols-3 max-w-6xl";
}

function Timer() {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const mm = String(Math.floor(seconds / 60)).padStart(2, "0");
  const ss = String(seconds % 60).padStart(2, "0");
  return (
    <span className="font-mono text-sm tabular-nums text-slate-400">
      {mm}:{ss}
    </span>
  );
}

function ParticipantTile({ trackRef }: { trackRef: TrackReferenceOrPlaceholder }) {
  const participant = trackRef.participant;
  const speaking = useIsSpeaking(participant);
  const isScreen = trackRef.source === Track.Source.ScreenShare;
  const hasVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted;
  const name = participant.name || participant.identity;

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-2xl bg-navy-800 ring-2 transition ${
        speaking && !isScreen ? "ring-accent-400" : "ring-transparent"
      }`}
    >
      {hasVideo ? (
        <VideoTrack
          trackRef={trackRef}
          className={`h-full w-full ${isScreen ? "bg-black object-contain" : "object-cover"} ${
            participant.isLocal && !isScreen ? "-scale-x-100" : ""
          }`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-400 text-2xl font-bold text-white">
            {getInitials(name)}
          </span>
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-navy-950/70 px-2.5 py-1 text-sm text-white backdrop-blur">
        {isScreen ? (
          <MonitorUp size={14} className="text-accent-400" />
        ) : (
          !participant.isMicrophoneEnabled && <MicOff size={14} className="text-red-400" />
        )}
        <span className="max-w-[12rem] truncate">
          {isScreen ? `${name}'s screen` : name}
          {participant.isLocal && !isScreen && " (You)"}
        </span>
      </div>
    </div>
  );
}

function VideoGrid() {
  const tracks = useTracks([
    { source: Track.Source.Camera, withPlaceholder: true },
    { source: Track.Source.ScreenShare, withPlaceholder: false },
  ]);

  const screens = tracks.filter((t) => t.source === Track.Source.ScreenShare);
  const cameras = tracks.filter((t) => t.source === Track.Source.Camera);

  if (screens.length > 0) {
    return (
      <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-6 lg:flex-row">
        <div className="flex flex-1 items-center justify-center">
          <div className="w-full max-w-5xl">
            <ParticipantTile trackRef={screens[0]} />
          </div>
        </div>
        <div className="grid grid-cols-2 content-start gap-3 sm:grid-cols-3 lg:w-64 lg:grid-cols-1">
          {cameras.map((t) => (
            <ParticipantTile key={`${t.participant.identity}-camera`} trackRef={t} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
      <div className={`grid w-full gap-4 ${gridClass(cameras.length)}`}>
        {cameras.map((t) => (
          <ParticipantTile key={`${t.participant.identity}-camera`} trackRef={t} />
        ))}
      </div>
    </div>
  );
}

type ChatMessage = {
  id?: string;
  message: string;
  timestamp: number;
  from?: { name?: string; identity: string; isLocal: boolean };
};

function ChatPanel({
  messages,
  onSend,
  sending,
  onClose,
}: {
  messages: ChatMessage[];
  onSend: (text: string) => Promise<void>;
  sending: boolean;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText("");
    await onSend(value);
  }

  return (
    <>
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3">
        <h2 className="font-semibold text-white">Meeting chat</h2>
        <button
          onClick={onClose}
          aria-label="Close chat"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-navy-800 hover:text-white"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <p className="mt-10 text-center text-sm text-slate-500">
            No messages yet. Say hello to everyone.
          </p>
        ) : (
          messages.map((m, i) => {
            const mine = m.from?.isLocal ?? false;
            return (
              <div key={m.id ?? i} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <span className="mb-1 text-xs text-slate-500">
                  {mine ? "You" : m.from?.name || m.from?.identity} · {formatTime(m.timestamp)}
                </span>
                <p
                  className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 text-sm ${
                    mine ? "bg-brand-600 text-white" : "bg-navy-800 text-slate-100"
                  }`}
                >
                  {m.message}
                </p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-navy-800 p-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message"
          maxLength={500}
          className="min-w-0 flex-1 rounded-xl border border-navy-700 bg-navy-800 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
        />
        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Send message"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Send size={16} />
        </button>
      </form>
    </>
  );
}

function ParticipantsPanel({ onClose }: { onClose: () => void }) {
  const participants = useParticipants();

  return (
    <>
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3">
        <h2 className="font-semibold text-white">Participants ({participants.length})</h2>
        <button
          onClick={onClose}
          aria-label="Close participants"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-navy-800 hover:text-white"
        >
          <X size={18} />
        </button>
      </div>
      <ul className="flex-1 space-y-1 overflow-y-auto p-3">
        {participants.map((p) => {
          const name = p.name || p.identity;
          return (
            <li key={p.identity} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-navy-800/60">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-400 text-xs font-bold text-white">
                {getInitials(name)}
              </span>
              <span className="min-w-0 flex-1 truncate text-sm text-slate-100">
                {name}
                {p.isLocal && <span className="text-slate-500"> (You)</span>}
              </span>
              {p.isMicrophoneEnabled ? (
                <Mic size={16} className="text-emerald-400" />
              ) : (
                <MicOff size={16} className="text-red-400" />
              )}
              {p.isCameraEnabled ? (
                <Video size={16} className="text-emerald-400" />
              ) : (
                <VideoOff size={16} className="text-slate-500" />
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

type ControlProps = {
  label: string;
  onClick: () => void;
  children: ReactNode;
  tone?: "default" | "off" | "active" | "danger";
  badge?: number;
};

function ControlButton({ label, onClick, children, tone = "default", badge = 0 }: ControlProps) {
  const styles = {
    default: "bg-navy-700 text-white hover:bg-navy-700/70",
    off: "bg-red-500/90 text-white hover:bg-red-500",
    active: "bg-brand-600 text-white hover:bg-brand-500",
    danger: "bg-red-600 px-6 text-white hover:bg-red-500",
  };
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`relative flex h-12 min-w-12 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 ${styles[tone]}`}
    >
      {children}
      {badge > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-400 px-1 text-xs font-bold text-navy-950">
          {badge > 9 ? "9+" : badge}
        </span>
      )}
    </button>
  );
}

type ControlsProps = {
  isHost: boolean;
  panel: Panel;
  unread: number;
  onTogglePanel: (p: Exclude<Panel, null>) => void;
  onLeave: () => void;
  onEnd: () => void;
};

function Controls({ isHost, panel, unread, onTogglePanel, onLeave, onEnd }: ControlsProps) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } =
    useLocalParticipant();
  const [deviceError, setDeviceError] = useState("");
  const canShareScreen =
    typeof navigator !== "undefined" && !!navigator.mediaDevices && "getDisplayMedia" in navigator.mediaDevices;

  async function toggleMic() {
    setDeviceError("");
    try {
      await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
    } catch {
      setDeviceError("Could not access the microphone. Check your browser permissions.");
    }
  }

  async function toggleCamera() {
    setDeviceError("");
    try {
      await localParticipant.setCameraEnabled(!isCameraEnabled);
    } catch {
      setDeviceError("Could not access the camera. Check your browser permissions.");
    }
  }

  async function toggleScreen() {
    setDeviceError("");
    try {
      await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch {
      // The user closing the picker also lands here, so only show a short hint
      setDeviceError("Screen sharing was cancelled or is not allowed.");
    }
  }

  return (
    <footer className="border-t border-navy-800 bg-navy-950/60 px-4 py-4">
      {deviceError && <p className="mb-3 text-center text-sm text-red-300">{deviceError}</p>}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <ControlButton
          label={isMicrophoneEnabled ? "Mute microphone" : "Unmute microphone"}
          onClick={toggleMic}
          tone={isMicrophoneEnabled ? "default" : "off"}
        >
          {isMicrophoneEnabled ? <Mic size={20} /> : <MicOff size={20} />}
        </ControlButton>

        <ControlButton
          label={isCameraEnabled ? "Turn off camera" : "Turn on camera"}
          onClick={toggleCamera}
          tone={isCameraEnabled ? "default" : "off"}
        >
          {isCameraEnabled ? <Video size={20} /> : <VideoOff size={20} />}
        </ControlButton>

        {canShareScreen && (
          <ControlButton
            label={isScreenShareEnabled ? "Stop sharing" : "Share screen"}
            onClick={toggleScreen}
            tone={isScreenShareEnabled ? "active" : "default"}
          >
            {isScreenShareEnabled ? <MonitorX size={20} /> : <MonitorUp size={20} />}
          </ControlButton>
        )}

        <ControlButton
          label="Chat"
          onClick={() => onTogglePanel("chat")}
          tone={panel === "chat" ? "active" : "default"}
          badge={unread}
        >
          <MessageSquare size={20} />
        </ControlButton>

        <ControlButton
          label="Participants"
          onClick={() => onTogglePanel("participants")}
          tone={panel === "participants" ? "active" : "default"}
        >
          <Users size={20} />
        </ControlButton>

        <ControlButton label="Leave meeting" onClick={onLeave} tone="danger">
          <PhoneOff size={20} />
        </ControlButton>

        {isHost && (
          <button
            onClick={onEnd}
            className="rounded-full border border-red-500/40 px-4 py-3 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
          >
            End for everyone
          </button>
        )}
      </div>
    </footer>
  );
}

function RoomHeader({ meeting }: { meeting: Meeting }) {
  const participants = useParticipants();
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    await navigator.clipboard.writeText(meeting.room_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <header className="flex items-center justify-between gap-4 border-b border-navy-800 bg-navy-950/60 px-4 py-3 sm:px-6">
      <div className="min-w-0">
        <h1 className="truncate font-semibold text-white">{meeting.title}</h1>
        <div className="mt-0.5 flex items-center gap-3">
          <Timer />
          <button
            onClick={copyCode}
            aria-label="Copy room code"
            className="inline-flex items-center gap-1.5 font-mono text-sm text-accent-400 hover:text-accent-400/80"
          >
            {meeting.room_code}
            {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          </button>
        </div>
      </div>
      <div className="inline-flex items-center gap-2 rounded-full border border-navy-700 bg-navy-800/60 px-3 py-1.5 text-sm text-slate-300">
        <Users size={15} />
        {participants.length}
      </div>
    </header>
  );
}

type ShellProps = {
  meeting: Meeting;
  isHost: boolean;
  onLeave: () => void;
  onEnd: () => void;
};

function RoomShell({ meeting, isHost, onLeave, onEnd }: ShellProps) {
  const [panel, setPanel] = useState<Panel>(null);
  const [lastSeen, setLastSeen] = useState(0);
  const { chatMessages, send, isSending } = useChat();

  const messages = chatMessages as unknown as ChatMessage[];
  const unread = panel === "chat" ? 0 : Math.max(0, messages.length - lastSeen);

  useEffect(() => {
    if (panel === "chat") setLastSeen(messages.length);
  }, [panel, messages.length]);

  function togglePanel(next: Exclude<Panel, null>) {
    setPanel((current) => (current === next ? null : next));
  }

  async function handleSend(text: string) {
    await send(text);
  }

  return (
    <>
      <RoomHeader meeting={meeting} />
      <div className="relative flex min-h-0 flex-1">
        <VideoGrid />
        {panel && (
          <aside className="absolute inset-y-0 right-0 z-20 flex w-full flex-col border-l border-navy-800 bg-navy-900 sm:w-80 lg:static lg:z-auto">
            {panel === "chat" ? (
              <ChatPanel
                messages={messages}
                onSend={handleSend}
                sending={isSending}
                onClose={() => setPanel(null)}
              />
            ) : (
              <ParticipantsPanel onClose={() => setPanel(null)} />
            )}
          </aside>
        )}
      </div>
      <Controls
        isHost={isHost}
        panel={panel}
        unread={unread}
        onTogglePanel={togglePanel}
        onLeave={onLeave}
        onEnd={onEnd}
      />
      <RoomAudioRenderer />
    </>
  );
}

export default function Room() {
  const { roomCode = "" } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [join, setJoin] = useState<JoinInfo | null>(null);
  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getMeeting(roomCode), api.joinMeeting(roomCode)])
      .then(([m, j]) => {
        if (cancelled) return;
        setMeeting(m);
        setJoin(j);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Could not join the meeting");
      });
    return () => {
      cancelled = true;
    };
  }, [roomCode]);

  async function endMeeting() {
    try {
      await api.endMeeting(roomCode);
    } finally {
      navigate("/dashboard");
    }
  }

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-2xl font-bold text-white">Unable to join</h1>
        <p className="max-w-sm text-slate-400">{error}</p>
        <Button onClick={() => navigate("/dashboard")}>Back to dashboard</Button>
      </div>
    );
  }

  if (!join || !meeting) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3">
        <span className="h-8 w-8 animate-spin rounded-full border-4 border-navy-700 border-t-brand-500" />
        <p className="text-sm text-slate-400">Joining meeting...</p>
      </div>
    );
  }

  return (
    <LiveKitRoom
      serverUrl={join.livekit_url}
      token={join.token}
      connect
      audio={false}
      video={false}
      onDisconnected={() => navigate("/dashboard")}
      onError={(e) => setError(e.message)}
      className="flex h-screen flex-col bg-navy-900"
    >
      <RoomShell
        meeting={meeting}
        isHost={meeting.host_id === user?.id}
        onLeave={() => navigate("/dashboard")}
        onEnd={endMeeting}
      />
    </LiveKitRoom>
  );
}