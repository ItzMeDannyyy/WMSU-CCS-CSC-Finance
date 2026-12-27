import { Layers } from "lucide-react";

interface SlicePlaceholderPageProps {
  title: string;
  description: string;
  sliceLabel: string;
}

export function SlicePlaceholderPage({
  title,
  description,
  sliceLabel,
}: SlicePlaceholderPageProps) {
  return (
    <div className="max-w-3xl">
      <div className="mb-6">
        <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
          {sliceLabel}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-1 text-sm text-slate-600">{description}</p>
      </div>

      <section className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Layers size={22} strokeWidth={1.5} aria-hidden="true" />
        </div>
        <h2 className="text-sm font-semibold text-slate-900">Scheduled in {sliceLabel}</h2>
        <p className="mt-1 text-sm text-slate-500">
          Your officer session is verified. This workspace module will be connected in its
          upcoming vertical slice.
        </p>
      </section>
    </div>
  );
}
