"use client";

import dynamic from "next/dynamic";
import CircleLoader from "@/components/UI/loaders/CircleLoader";

const OpeningsList = dynamic(
  () => import("@/components/UserDashboardPage/IT_VENDOR/Openings/OpeningsList"),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center min-h-screen">
        <CircleLoader />
      </div>
    ),
  }
);

export default function VendorOpeningsPage() {
  return (
    <div className="w-full">
      <OpeningsList />
    </div>
  );
}
