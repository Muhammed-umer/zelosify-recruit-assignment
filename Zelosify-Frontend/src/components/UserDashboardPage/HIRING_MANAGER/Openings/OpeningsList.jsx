"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Briefcase, MapPin, Calendar, ArrowRight, RefreshCw } from "lucide-react";
import axiosInstance from "@/utils/Axios/AxiosInstance";

export default function OpeningsList() {
  const [openings, setOpenings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOpenings = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await axiosInstance.get("/hiring-manager/openings");
      if (response.data?.status === "success") {
        setOpenings(response.data.data || []);
      } else {
        throw new Error("Failed to load openings");
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.message || "An error occurred while fetching openings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOpenings();
  }, []);

  if (loading && openings.length === 0) {
    return (
      <div className="p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center">
          <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
          <div className="h-6 w-32 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-48 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 bg-white dark:bg-zinc-900/50 animate-pulse space-y-4">
              <div className="h-6 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              <div className="h-4 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              <div className="h-4 w-2/3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8 max-w-7xl mx-auto">
      <div className="flex justify-between items-center border-b border-zinc-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">My Managed Openings</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Review submissions and check AI recommendations for openings you manage.
          </p>
        </div>
        <button
          onClick={fetchOpenings}
          className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl text-red-700 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {!loading && openings.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-950/20">
          <Briefcase className="h-12 w-12 text-zinc-400 dark:text-zinc-600 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No openings assigned</h3>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm max-w-md mx-auto mt-1">
            You are not currently registered as the hiring manager for any job openings.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {openings.map((job) => (
            <div
              key={job.id}
              className="group relative flex flex-col justify-between border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 bg-white dark:bg-zinc-900/40 hover:bg-zinc-50 dark:hover:bg-zinc-900/80 hover:border-zinc-300 dark:hover:border-zinc-700 transition duration-200 shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <span className="inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                    {job.contractType || "Full-Time"}
                  </span>
                  <span className="text-xs text-zinc-400 dark:text-zinc-500 flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    {new Date(job.postedDate).toLocaleDateString()}
                  </span>
                </div>

                <h3 className="text-lg font-bold text-zinc-900 dark:text-white group-hover:text-primary transition">
                  {job.title}
                </h3>

                <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2">
                  {job.description || "No description provided."}
                </p>

                <div className="flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 pt-2">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {job.location || "Remote"}
                  </span>
                  <span>
                    Required: {job.experienceMin} - {job.experienceMax || "Any"} yrs
                  </span>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
                <Link
                  href={`/hiring-manager/openings/${job.id}`}
                  className="w-full flex items-center justify-between text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-primary transition"
                >
                  <span>Review Submissions</span>
                  <ArrowRight className="h-4 w-4 transform group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
