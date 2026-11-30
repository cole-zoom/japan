import { Suspense } from "react";
import { Sidebar } from "@/components/Sidebar";
import { SidebarAccount } from "@/components/SidebarAccount";
import { getTrip } from "@/lib/data";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { events } = await getTrip();
  return (
    <>
      <Sidebar
        toBook={events.filter((e) => e.status === "to-book").length}
        account={
          <Suspense fallback={<div className="h-[52px]" />}>
            <SidebarAccount />
          </Suspense>
        }
      />
      <main className="flex min-w-0 flex-1 flex-col">{children}</main>
    </>
  );
}
