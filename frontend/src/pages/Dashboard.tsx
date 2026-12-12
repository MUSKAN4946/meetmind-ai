import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Check, CheckCircle2, Copy, LogIn, LogOut, Plus, Radio, Video } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Button from "../components/Button";
import Input from "../components/Input";
import Logo from "../components/Logo";
import { useAuth } from "../context/AuthContext";
import { api, ApiError } from "../lib/api";
import type { Meeting } from "../lib/api";

const statusStyles: Record<Meeting["status"], string> = {
  scheduled: "bg-slate-500/15 text-slate-300 ring-slate-500/30",
  live: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
  ended: "bg-navy-700/60 text-slate-400 ring-navy-700",
};

// The backend returns UTC times without a "Z" suffix, so we add it to display local time
function formatDate(value: string): string {
  const iso = /Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value}Z`;
  return new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

type Stat = { label: string; value: number; icon: LucideIcon; tone: string };

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [joinCode, setJoinCode] = useState("");
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    api
      .listMeetings()
      .then(setMeetings)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Could not load meetings"))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      const meeting = await api.createMeeting(title.trim());
      setMeetings((prev) => [meeting, ...prev]);
      setTitle("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create meeting");
    } finally {
      setCreating(false);
    }
  }

  function handleJoin(e: FormEvent) {
    e.preventDefault();
    const code = joinCode.trim().toLowerCase();
    if (code) navigate(`/room/${code}`);
  }

  async function copyCode(code: string) {
    await navigator.clipboard.writeText(code);
    setCopied(code);
    setTimeout(() => setCopied(""), 1500);
  }

  const stats: Stat[] = [
    { label: "Total meetings", value: meetings.length, icon: Video, tone: "bg-brand-600/15 text-brand-400" },
    {
      label: "Live now",
      value: meetings.filter((m) => m.status === "live").length,
      icon: Radio,
      tone: "bg-emerald-500/15 text-emerald-400",
    },
    {
      label: "Completed",
      value: meetings.filter((m) => m.status === "ended").length,
      icon: CheckCircle2,
      tone: "bg-accent-400/15 text-accent-400",
    },
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-navy-800 bg-navy-900/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Logo size={32} />
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-3 rounded-full border border-navy-700 bg-navy-800/60 py-1 pl-1 pr-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-brand-600 to-accent-400 text-xs font-bold text-white">
                {getInitials(user?.name ?? "")}
              </span>
              <div className="hidden leading-tight sm:block">
                <p className="text-sm font-medium text-white">{user?.name}</p>
                <p className="text-xs text-slate-400">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="inline-flex items-center gap-2 rounded-lg border border-navy-700 px-3 py-2 text-sm text-slate-300 transition hover:bg-navy-800 hover:text-white"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-6 py-10">
        <section className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight text-white">
            {getGreeting()}, {user?.name.split(" ")[0]}
          </h1>
          <p className="text-slate-400">Your meetings and AI-generated notes, all in one place.</p>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <div
              key={label}
              className="flex items-center gap-4 rounded-2xl border border-navy-800 bg-navy-800/50 p-5"
            >
              <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${tone}`}>
                <Icon size={20} />
              </span>
              <div>
                <p className="text-sm text-slate-400">{label}</p>
                <p className="text-2xl font-bold text-white">{value}</p>
              </div>
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-navy-800 bg-gradient-to-br from-navy-800/70 to-navy-800/30 p-6">
          <h2 className="text-lg font-semibold text-white">Start a new meeting</h2>
          <p className="mb-4 text-sm text-slate-400">
            Give it a title and share the room code with your participants.
          </p>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Meeting title"
                name="title"
                placeholder="e.g. Weekly team standup"
                required
                minLength={2}
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <Button type="submit" loading={creating} className="sm:h-[42px]">
              <Plus size={16} />
              Create meeting
            </Button>
          </form>
        </section>

        <section className="rounded-2xl border border-navy-800 bg-navy-800/50 p-6">
          <h2 className="text-lg font-semibold text-white">Join a meeting</h2>
          <p className="mb-4 text-sm text-slate-400">Enter the room code you received from the host.</p>
          <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <Input
                label="Room code"
                name="joinCode"
                placeholder="abc-defg-hij"
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
              />
            </div>
            <Button type="submit" className="sm:h-[42px]">
              <LogIn size={16} />
              Join meeting
            </Button>
          </form>
        </section>

        {error && (
          <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </p>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-white">Your meetings</h2>
            {!loading && meetings.length > 0 && (
              <span className="text-sm text-slate-400">{meetings.length} total</span>
            )}
          </div>

          {loading ? (
            <ul className="grid gap-4 sm:grid-cols-2">
              {[0, 1].map((i) => (
                <li key={i} className="h-36 animate-pulse rounded-2xl border border-navy-800 bg-navy-800/40" />
              ))}
            </ul>
          ) : meetings.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-navy-700 p-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-navy-800 text-slate-400">
                <Video size={22} />
              </span>
              <p className="font-medium text-white">No meetings yet</p>
              <p className="max-w-xs text-sm text-slate-400">
                Create your first meeting above and it will show up here.
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {meetings.map((m) => (
                <li
                  key={m.id}
                  className="space-y-4 rounded-2xl border border-navy-800 bg-navy-800/50 p-5 transition hover:border-brand-600/50 hover:bg-navy-800/80"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-white">{m.title}</h3>
                      <p className="mt-1 text-sm text-slate-400">{formatDate(m.created_at)}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${statusStyles[m.status]}`}
                    >
                      {m.status === "live" && (
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                      )}
                      {m.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      onClick={() => copyCode(m.room_code)}
                      aria-label={`Copy room code ${m.room_code}`}
                      className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-3 py-2 font-mono text-sm text-accent-400 transition hover:bg-navy-950"
                    >
                      {m.room_code}
                      {copied === m.room_code ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : (
                        <Copy size={14} />
                      )}
                    </button>
                    {m.status !== "ended" && (
                      <Button onClick={() => navigate(`/room/${m.room_code}`)} className="py-2">
                        <LogIn size={16} />
                        Join
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}