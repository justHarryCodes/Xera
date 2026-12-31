export function ProfileSkeleton() {
  return (
    <div className="container-page py-5 sm:py-8" aria-label="Loading profile">
      <div className="h-4 w-32 animate-pulse rounded bg-sand-deep" />
      <div className="mt-4 h-28 animate-pulse rounded-[1.75rem] bg-sand-deep sm:h-40" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <div className="-mt-12 px-1 sm:-mt-14 sm:px-6">
          <div className="h-24 w-24 rounded-full border-[6px] border-sand bg-white sm:h-28 sm:w-28" />
          <div className="mt-3 h-8 w-56 animate-pulse rounded bg-sand-deep" />
          <div className="mt-2 h-4 w-40 animate-pulse rounded bg-sand-deep" />
        </div>
        <div className="h-64 animate-pulse rounded-2xl bg-white lg:mt-6" />
      </div>
    </div>
  );
}
