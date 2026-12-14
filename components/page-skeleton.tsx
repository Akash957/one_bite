import { Skeleton } from "@/components/ui/skeleton";
export default function PageSkeleton() {
  return (
    <div className="wrap loading" role="status" aria-label="Loading page">
      <Skeleton className="sk-title" />
      <Skeleton className="sk-hero" />
      <div className="sk-row">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    </div>
  );
}
