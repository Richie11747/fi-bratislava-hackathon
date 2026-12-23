import { PageSkeleton } from "@/components/features/page-skeleton";

/** Hackathon pages render their own room chrome, so the skeleton gets a plain centered frame. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
      <PageSkeleton />
    </main>
  );
}
