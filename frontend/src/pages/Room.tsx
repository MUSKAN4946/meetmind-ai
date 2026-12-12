import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  VideoTrack,
  isTrackReference,
  useIsSpeaking,
  useLocalParticipant,
  useParticipants,
  useTracks,
} from "@livekit/components-react";
import type { TrackReferenceOrPlaceholder } from "@livekit/components-react";
import { Track } from "livekit-client";
import { Check, Copy, Mic, MicOff, PhoneOff, Users, Video, VideoOff } from "lucide-react";
import Button from "../components/Button";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { JoinInfo, Meeting } from "../lib/api";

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
  return <span className="font-mono text-sm tabular-nums text-slate-400">{mm}:{ss}</span>;
}

function ParticipantTile({ trackRef }: { trackRef: TrackReferenceOrPlaceholder }) {
  const participant = trackRef.participant;
  const speaking = useIsSpeaking(participant);
  const hasVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted;
  const name = participant.name || participant.identity;

  return (
    <div
      className={`relative aspect-video overflow-hidden rounded-2xl bg-navy-800 ring-2 transition ${
        speaking ? "ring-accent-400" : "ring-transparent"
      }`}
    >
      {hasVideo ? (
        <VideoTrack
          trackRef={trackRef}
          className={`h-full w-full object-cover ${participant.isLocal ? "-scale-x-100" : ""}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-400 text-2xl font-bold text-white">
            {getInitials(name)}
          </span>
        </div>
      )}

      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-navy-950/70 px-2.5 py-1 text-sm text-white backdrop-blur">
        {!participant.isMicrophoneEnabled && <MicOff size={14} className="text-red-400" />}
        <span className="max-w-[10rem] truncate">
          {name}
          {participant.isLocal && " (You)"}
        </span>
      </div>
    </div>
  );
}

function VideoGrid() {
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }]);

  return (
    <div className="flex flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
      <div className={`grid w-full gap-4 ${gridClass(tracks.length)}`}>
        {tracks.map((t) => (
          <ParticipantTile key={t.participant.identity} trackRef={t} />
        ))}
      </div>
    </div>
  );
}

type ControlProps = {
  label: string;
  onClick: () => void;
  children: ReactNode;
  tone?: "default" | "off" | "danger";
};

function ControlButton({ label, onClick, children, tone = "default" }: ControlProps) {
  const styles = {
    default: "bg-navy-700 text-white hover:bg-navy-700/70",
    off: "bg-red-500/90 text-white hover:bg-red-500",
    danger: "bg-red-600 text-white hover:bg-red-500 px-6",
  };
  return (
    <button
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`flex h-12 min-w-12 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 ${styles[tone]}`}
    >
      {children}
    </button>
  );
}

function Controls({ isHost, onLeave, onEnd }: { isHost: boolean; onLeave: () => void; onEnd: () => void }) {
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant();
  const [deviceError, setDeviceError] = useState("");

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

  return (
    <footer className="border-t border-navy-800 bg-navy-950/60 px-4 py-4">
      {deviceError && <p className="mb-3 text-center text-sm text-red-300">{deviceError}</p>}
      <div className="flex items-center justify-center gap-3">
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

        <ControlButton label="Leave meeting" onClick={onLeave} tone="danger">
          <PhoneOff size={20} />
        </ControlButton>

        {isHost && (
          <button
            onClick={onEnd}
            className="ml-2 rounded-full border border-red-500/40 px-4 py-3 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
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
      <RoomHeader meeting={meeting} />
      <VideoGrid />
      <Controls
        isHost={meeting.host_id === user?.id}
        onLeave={() => navigate("/dashboard")}
        onEnd={endMeeting}
      />
      <RoomAudioRenderer />
    </LiveKitRoom>
  );
}