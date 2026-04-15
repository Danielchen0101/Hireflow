type SetupNoticeProps = {
  title: string;
  description: string;
  note?: string;
};

export function SetupNotice({ title, description, note }: SetupNoticeProps) {
  return (
    <div className="rounded-3xl border border-dashed border-line bg-white/80 p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm text-slate-600">{description}</p>
      {note ? <p className="mt-4 text-xs text-slate-500">{note}</p> : null}
    </div>
  );
}
