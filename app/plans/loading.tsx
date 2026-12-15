import PageSkeleton from "@/app/components/PageSkeleton";

/** Plans fetches on the server; this paints immediately while that runs. */
export default function Loading() {
  return <PageSkeleton label="Loading your plans" />;
}
