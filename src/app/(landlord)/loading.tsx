export default function LandlordLoading() {
  return (
    <div className="md:pl-60 pt-14 md:pt-0">
      <div className="p-4 md:p-6 lg:p-8 space-y-4 animate-pulse">
        <div className="h-8 w-52 rounded bg-muted" />
        <div className="h-4 w-36 rounded bg-muted" />
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mt-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg bg-muted" />
          ))}
        </div>
        <div className="grid gap-4 md:grid-cols-2 mt-4">
          <div className="h-56 rounded-lg bg-muted" />
          <div className="h-56 rounded-lg bg-muted" />
        </div>
      </div>
    </div>
  );
}
