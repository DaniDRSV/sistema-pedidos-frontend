export default function LiveBadge({ connected, light = false }) {
  const tone = connected
    ? light
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
    : light
      ? "border-slate-200 bg-slate-100 text-slate-500"
      : "border-slate-700 bg-slate-800 text-slate-400";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${tone}`}>
      <span className={`h-2 w-2 rounded-full ${connected ? "animate-pulse bg-emerald-500" : "bg-slate-500"}`} />
      {connected ? "En vivo" : "Reconectando…"}
    </span>
  );
}
