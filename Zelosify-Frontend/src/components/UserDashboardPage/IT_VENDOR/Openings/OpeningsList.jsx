"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Briefcase, MapPin, Calendar, ArrowRight, RefreshCw } from "lucide-react";
import axiosInstance from "@/utils/Axios/AxiosInstance";

export default function OpeningsList() {
  const [openings, setOpenings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const fetchOpenings = async (currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await axiosInstance.get(`/vendor/openings?page=${currentPage}&limit=9`);
      if (response.data?.status === "success") {
        setOpenings(response.data.data);
        setTotalPages(response.data.pagination?.totalPages || 1);
        setTotalItems(response.data.pagination?.totalItems || 0);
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
    fetchOpenings(page);
  }, [page]);

  const handlePrevPage = () => {
    if (page > 1) setPage((prev) => prev - 1);
  };

  const handleNextPage = () => {
    if (page < totalPages) setPage((prev) => prev + 1);
  };

  if (loading && openings.length === 0) {
    return (
      <div className="p-8 space-y-6 max-w-7xl mx-auto">
        <div className="flex justify-between items-center">
          <div className="h-8 w-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
          <div className="h-6 w-32 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 bg-white dark:bg-zinc-900/50 animate-pulse space-y-4">
              <div className="h-6 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              <div className="h-4 w-1/2 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              <div className="h-4 w-2/3 bg-zinc-200 dark:bg-zinc-800 rounded"></div>
              <div className="h-8 w-1/3 bg-zinc-200 dark:bg-zinc-800 rounded mt-4"></div>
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
          <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-white">Job Openings</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Submit candidate profiles for the roles listed below.
          </p>
        </div>
        <button
          onClick={() => fetchOpenings(page)}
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
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No active openings</h3>
          <p className="text-zinc-500 dark:text-zinc-400 text-sm max-w-md mx-auto mt-1">
            There are currently no openings listed under your tenant profile. Please check back later.
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-900/20 shadow-sm backdrop-blur-sm">
            <table className="w-full min-w-[800px] text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/20 text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                  <th className="py-4 px-6">Title</th>
                  <th className="py-4 px-6">Location</th>
                  <th className="py-4 px-6">Contract Type</th>
                  <th className="py-4 px-6">Posted Date</th>
                  <th className="py-4 px-6">Hiring Manager</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/60">
                {openings.map((job) => (
                  <tr
                    key={job.id}
                    className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition duration-150 ease-in-out text-sm"
                  >
                    <td className="py-4 px-6 font-semibold text-zinc-900 dark:text-white">
                      <Link
                        href={`/vendor/openings/${job.id}`}
                        className="hover:text-primary transition-colors duration-150 flex items-center gap-2 font-bold"
                      >
                        <Briefcase className="h-4 w-4 text-zinc-400" />
                        {job.title}
                      </Link>
                    </td>
                    <td className="py-4 px-6 text-zinc-600 dark:text-zinc-300">
                      <div className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                        {job.location || "Remote"}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        job.contractType?.toLowerCase() === "contract"
                          ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-400 border border-blue-200/40 dark:border-blue-900/30"
                          : "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/40 dark:border-emerald-900/30"
                      }`}>
                        {job.contractType || "Full-Time"}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-zinc-500 dark:text-zinc-400">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                        {new Date(job.postedDate).toLocaleDateString(undefined, {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-zinc-700 dark:text-zinc-300">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                          {job.hiringManagerName
                            ? job.hiringManagerName.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()
                            : "HM"}
                        </div>
                        <span>{job.hiringManagerName || "Hiring Manager"}</span>
                      </div>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <Link
                        href={`/vendor/openings/${job.id}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-white bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-700 hover:text-primary transition duration-150 shadow-sm"
                      >
                        <span>Apply</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center border-t border-zinc-200 dark:border-zinc-800 pt-6">
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                Showing page <strong className="text-zinc-900 dark:text-white">{page}</strong> of{" "}
                <strong className="text-zinc-900 dark:text-white">{totalPages}</strong> ({totalItems} openings)
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handlePrevPage}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-sm font-medium border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition"
                >
                  Previous
                </button>
                <button
                  onClick={handleNextPage}
                  disabled={page === totalPages}
                  className="px-3 py-1.5 text-sm font-medium border border-zinc-200 dark:border-zinc-800 rounded-lg bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
