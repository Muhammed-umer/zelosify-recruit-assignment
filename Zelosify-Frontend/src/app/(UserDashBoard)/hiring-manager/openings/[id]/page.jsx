"use client";

import dynamic from "next/dynamic";
import CircleLoader from "@/components/UI/loaders/CircleLoader";

const OpeningDetails = dynamic(
  () => import("@/components/UserDashboardPage/HIRING_MANAGER/Openings/OpeningDetails"),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-screen">
        <CircleLoader />
      </div>
    ),
  }
);

export default function HiringManagerOpeningDetailsPage() {
  return (
    <div className="w-full">
      <OpeningDetails />
    </div>
  );
}
