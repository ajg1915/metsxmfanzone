import { createContext, useContext, useState, type ReactNode } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { Tone } from "@/lib/memberAdmin";

export const toneText: Record<Tone, string> = { bad: "text-[#ff9b9b]", warn: "text-[#ffcf70]", ok: "text-[#8fd6a8]", mute: "text-[#9dafc8]" };
export const toneDot: Record<Tone, string> = { bad: "bg-[#ff9b9b]", warn: "bg-[#ffcf70]", ok: "bg-[#8fd6a8]", mute: "bg-[#6f83a3]" };

const base = "inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-[15px] transition-colors disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ff7a3d]";
export const primary = `${base} bg-[#ff5910] font-bold text-[#0b1220] hover:bg-[#ff7433]`;
export const secondary = `${base} border border-[#3a4d73] font-semibold text-[#e9eff7] hover:bg-white/5`;
export const field = "h-12 w-full rounded-xl border border-[#3a4d73] !bg-[#111c31] px-3.5 text-base text-white placeholder:text-[#9dafc8] focus:outline-none focus:ring-2 focus:ring-[#ff5910]/60";

type Ask = { title: string; body: string; yes: string; danger?: boolean };
const AskContext = createContext<(a: Ask) => Promise<boolean>>(async () => false);
/** Asks before anything that stops billing, ends access or deletes. Resolves true only on the confirm button. */
export const useAsk = () => useContext(AskContext);

export function AskProvider({ children }: { children: ReactNode }) {
  const [q, setQ] = useState<(Ask & { done: (v: boolean) => void }) | null>(null);
  const close = (v: boolean) => { q?.done(v); setQ(null); };
  return (
    <AskContext.Provider value={(a) => new Promise((done) => setQ({ ...a, done }))}>
      {children}
      <AlertDialog open={!!q} onOpenChange={(o) => !o && close(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{q?.title}</AlertDialogTitle>
            <AlertDialogDescription className="text-[15px] leading-relaxed">{q?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Go back</AlertDialogCancel>
            <AlertDialogAction onClick={() => close(true)} className={`min-h-11 ${q?.danger ? "bg-destructive text-destructive-foreground hover:bg-destructive/90" : ""}`}>{q?.yes}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AskContext.Provider>
  );
}
