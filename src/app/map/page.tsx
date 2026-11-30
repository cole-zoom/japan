import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { TripMap } from "@/components/TripMap";
import { getTrip } from "@/lib/data";

async function MapWithDay({ searchParams }: { searchParams: PageProps<"/map">["searchParams"] }) {
  const [{ day }, trip] = await Promise.all([searchParams, getTrip()]);
  return <TripMap trip={trip} initialDay={typeof day === "string" ? Number(day) || 0 : 0} />;
}

export default function MapPage({ searchParams }: PageProps<"/map">) {
  return (
    <div className="flex h-screen flex-col">
      <PageHeader title="Map" />
      <Suspense fallback={<div className="flex-1 bg-line-soft" />}>
        <MapWithDay searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
