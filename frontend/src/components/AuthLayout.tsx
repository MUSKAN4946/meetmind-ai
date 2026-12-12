import type { ReactNode } from "react";
import { FileText, Sparkles, Video } from "lucide-react";
import Logo from "./Logo";

const features = [
  { icon: Video, text: "HD video meetings in one click" },
  { icon: FileText, text: "Live transcription of every meeting" },
  { icon: Sparkles, text: "AI summary and action items" },
];

type Props = {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
};

export default function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-navy-950 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-600/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-accent-400/20 blur-3xl" />

        <div className="relative">
          <Logo />
        </div>

        <div className="relative space-y-8">
          <h2 className="text-4xl font-bold leading-tight text-white">
            Meet smarter,
            <br />
            <span className="bg-gradient-to-r from-brand-400 to-accent-400 bg-clip-text text-transparent">
              let AI take the notes.
            </span>
          </h2>
          <ul className="space-y-4">
            {features.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-slate-300">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-800 text-accent-400">
                  <Icon size={18} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-slate-500">© 2026 MeetMind AI</p>
      </aside>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md space-y-8">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold text-white">{title}</h1>
            <p className="text-slate-400">{subtitle}</p>
          </div>
          {children}
          <p className="text-center text-sm text-slate-400">{footer}</p>
        </div>
      </main>
    </div>
  );
}