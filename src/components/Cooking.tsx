export function Cooking({ detail }: { detail?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-gold/70 bg-olive-deep px-5 py-8 text-center">
      <p className="font-display text-[2rem] leading-none text-gold">
        TBD. The shop’s still cooking.
      </p>
      {detail ? <p className="mx-auto mt-3 max-w-xs text-sm leading-6 text-muted">{detail}</p> : null}
    </div>
  );
}
