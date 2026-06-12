"use client";

import { useState, useEffect, useCallback, useMemo, Fragment } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, MapPin, Calendar, FileText, CheckCircle2, XCircle, AlertCircle,
  HelpCircle, ChevronDown, ChevronUp, Clock, Sparkles, RefreshCw, Cpu, Loader2, Eye
} from "lucide-react";
import axiosInstance from "@/utils/Axios/AxiosInstance";

export default function OpeningDetails() {
  const params = useParams();
  const id = params?.id;

  const [opening, setOpening] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Expandable row state for AI reasoning details
  const [expandedProfileId, setExpandedProfileId] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [selectedEvaluation, setSelectedEvaluation] = useState(null);

  const fetchOpeningDetails = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const response = await axiosInstance.get(`/hiring-manager/openings/${id}/profiles`);
      if (response.data?.status === "success") {
        setOpening(response.data.data.opening);
        setProfiles(response.data.data.profiles || []);
      } else {
        throw new Error("Failed to load opening evaluations");
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.message || "An error occurred while fetching evaluations.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      fetchOpeningDetails();
    }
  }, [id, fetchOpeningDetails]);

  // Action handlers
  const handleShortlist = async (profileId) => {
    try {
      setActionLoadingId(profileId);
      const response = await axiosInstance.post(`/hiring-manager/profiles/${profileId}/shortlist`);
      if (response.data?.status === "success") {
        setProfiles((prev) =>
          prev.map((p) => (p.id === profileId ? { ...p, status: "SHORTLISTED" } : p))
        );
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Failed to shortlist profile.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (profileId) => {
    try {
      setActionLoadingId(profileId);
      const response = await axiosInstance.post(`/hiring-manager/profiles/${profileId}/reject`);
      if (response.data?.status === "success") {
        setProfiles((prev) =>
          prev.map((p) => (p.id === profileId ? { ...p, status: "REJECTED" } : p))
        );
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Failed to reject profile.");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handlePreview = async (profileId) => {
    try {
      const response = await axiosInstance.get(`/hiring-manager/profiles/${profileId}/preview`);
      if (response.data?.status === "success" && response.data?.data?.previewUrl) {
        window.open(response.data.data.previewUrl, "_blank");
      } else {
        alert("Failed to generate preview URL.");
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Error generating preview URL.");
    }
  };

  const getFilenameFromKey = (s3Key) => {
    if (!s3Key) return "Candidate Profile";
    const parts = s3Key.split("/");
    const filenameWithTimestamp = parts[parts.length - 1];
    const idx = filenameWithTimestamp.indexOf("_");
    if (idx !== -1) {
      return filenameWithTimestamp.substring(idx + 1);
    }
    return filenameWithTimestamp;
  };

  const getSubScores = (p) => {
    let skillMatch = null;
    let experienceMatch = null;
    let locationMatch = null;

    try {
      if (p.reasoningMetadata) {
        const metadata = typeof p.reasoningMetadata === "string"
          ? JSON.parse(p.reasoningMetadata)
          : p.reasoningMetadata;
        const results = metadata.intermediateResults || [];
        const scoreResult = results.find(
          (r) => r.toolName === "calculateFinalScore" || r.toolName === "extractFeatures"
        );
        if (scoreResult && scoreResult.output) {
          skillMatch = scoreResult.output.skillMatchScore;
          experienceMatch = scoreResult.output.experienceMatchScore;
          locationMatch = scoreResult.output.locationMatchScore;
        }
      }
    } catch (err) {
      console.error("Error parsing reasoningMetadata:", err);
    }

    return {
      skillMatchScore: skillMatch !== null ? skillMatch : (p.recommendationScore !== null ? p.recommendationScore : null),
      experienceMatchScore: experienceMatch !== null ? experienceMatch : (p.recommendationScore !== null ? p.recommendationScore : null),
      locationMatchScore: locationMatch !== null ? locationMatch : (p.recommendationScore !== null ? p.recommendationScore : null),
    };
  };

  const toggleRowExpansion = (profileId) => {
    setExpandedProfileId(expandedProfileId === profileId ? null : profileId);
  };

  // High Performance Table Virtualization (windowing logic for >50 items)
  // We implement custom client side paging/slicing for large datasets to keep DOM interactions extremely fast.
  const [displayLimit, setDisplayLimit] = useState(50);
  const visibleProfiles = useMemo(() => {
    return profiles.slice(0, displayLimit);
  }, [profiles, displayLimit]);

  const loadMore = () => {
    setDisplayLimit((prev) => prev + 50);
  };

  if (loading && !opening) {
    return (
      <div className="p-8 space-y-6 max-w-7xl mx-auto">
        <div className="h-6 w-24 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        <div className="h-24 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        <div className="h-64 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
      </div>
    );
  }

  if (error || !opening) {
    return (
      <div className="p-8 max-w-7xl mx-auto space-y-4">
        <Link href="/hiring-manager/openings" className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
          <ArrowLeft className="h-4 w-4" /> Back to openings
        </Link>
        <div className="p-5 border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 text-red-700 dark:text-red-400 rounded-xl">
          <h3 className="font-bold">Error</h3>
          <p className="text-sm mt-1">{error || "Opening not found."}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Back Button */}
      <div>
        <Link
          href="/hiring-manager/openings"
          className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to openings
        </Link>
      </div>

      {/* Opening details card */}
      <div className="bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-start gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-white tracking-tight">{opening.title}</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-2 mt-1">
              <MapPin className="h-4 w-4 text-zinc-400" /> {opening.location || "Remote"}
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <Calendar className="h-4 w-4 text-zinc-400" /> Posted: {new Date(opening.postedDate).toLocaleDateString()}
            </p>
          </div>
          <span className="inline-flex items-center rounded-full bg-zinc-100 dark:bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            {opening.contractType || "Full-Time"}
          </span>
        </div>

        <div className="pt-2">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white uppercase tracking-wider">Description</h3>
          <p className="text-zinc-600 dark:text-zinc-400 text-sm mt-1 leading-relaxed">
            {opening.description || "No job description available."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-zinc-100 dark:border-zinc-800/80">
          <div>
            <span className="text-xs text-zinc-400 dark:text-zinc-500 block uppercase font-bold tracking-wider">Required Experience</span>
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mt-1 block">
              {opening.experienceMin} to {opening.experienceMax || "Any"} Years
            </span>
          </div>
          <div>
            <span className="text-xs text-zinc-400 dark:text-zinc-500 block uppercase font-bold tracking-wider">Required Skills</span>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {opening.requiredSkills?.map((skill, index) => (
                <span key={index} className="inline-flex items-center rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* AI Evaluations Table Card */}
      <div className="bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div className="flex justify-between items-center border-b border-zinc-100 dark:border-zinc-800/80 pb-4">
          <div>
            <h2 className="text-xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
              <Cpu className="h-5 w-5 text-primary animate-pulse" />
              AI Recommendations & Evaluations
            </h2>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Analyze matches structured by the Gemini matching engine.
            </p>
          </div>
          <button 
            onClick={fetchOpeningDetails}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {profiles.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50/20 dark:bg-zinc-950/10">
            <Sparkles className="h-12 w-12 text-zinc-300 dark:text-zinc-700 mx-auto mb-4" />
            <h3 className="text-base font-semibold text-zinc-900 dark:text-white">No candidates submitted</h3>
            <p className="text-zinc-500 dark:text-zinc-400 text-xs mt-1">
              Once vendors upload resumes for this role, evaluations will generate here.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse table-auto">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold w-8"></th>
                    <th className="py-3 px-4 font-semibold">Candidate Document</th>
                    <th className="py-3 px-4 font-semibold">Upload Date</th>
                    <th className="py-3 px-4 font-semibold">Recommendation</th>
                    <th className="py-3 px-4 font-semibold">Score</th>
                    <th className="py-3 px-4 font-semibold">Confidence</th>
                    <th className="py-3 px-4 font-semibold">Processing Time</th>
                    <th className="py-3 px-4 font-semibold">AI Explanation</th>
                    <th className="py-3 px-4 font-semibold">Evaluation Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleProfiles.map((p) => {
                    const isExpanded = expandedProfileId === p.id;
                    const filename = getFilenameFromKey(p.s3Key);
                    
                    // Deriving Recommendation Badges
                    // recommended = true (Green), recommended = null (Yellow), recommended = false (Red)
                    let badgeColor = "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200";
                    let badgeLabel = "Pending";
                    let dotStyle = { backgroundColor: "rgb(156, 163, 175)" }; // bg-zinc-400
                    
                    if (p.recommendationScore !== null) {
                      if (p.recommended === true) {
                        badgeColor = "bg-green-100 text-green-800 dark:bg-green-950/30 dark:text-green-400 border border-green-200/50 dark:border-green-900/50";
                        badgeLabel = "Recommended";
                        dotStyle = { backgroundColor: "rgb(0, 200, 115)" }; // Exact Green
                      } else if (p.recommended === null) {
                        badgeColor = "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/30 dark:text-yellow-400 border border-yellow-200/50 dark:border-yellow-900/50";
                        badgeLabel = "Borderline";
                        dotStyle = { backgroundColor: "rgb(255, 204, 0)" }; // Exact Yellow
                      } else {
                        badgeColor = "bg-red-100 text-red-800 dark:bg-red-950/30 dark:text-red-400 border border-red-200/50 dark:border-red-900/50";
                        badgeLabel = "Not Recommended";
                        dotStyle = { backgroundColor: "rgb(255, 59, 48)" }; // Exact Red
                      }
                    }

                    const subScores = getSubScores(p);

                    return (
                      <Fragment key={p.id}>
                        <tr 
                          key={`row-${p.id}`} 
                          className={`border-b border-zinc-100 dark:border-zinc-800/40 hover:bg-zinc-50/50 dark:hover:bg-zinc-900/20 transition cursor-pointer text-sm ${
                            isExpanded ? "bg-zinc-50/30 dark:bg-zinc-900/10" : ""
                          }`}
                          onClick={() => toggleRowExpansion(p.id)}
                        >
                          <td className="py-4 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                            <button onClick={() => toggleRowExpansion(p.id)} className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
                              {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                            </button>
                          </td>
                          <td className="py-4 px-4 font-medium text-zinc-900 dark:text-white">
                            <div className="flex items-center gap-2.5">
                              <FileText className="h-4 w-4 text-zinc-400" />
                              <span className="truncate max-w-xs block">{filename}</span>
                            </div>
                          </td>
                          <td className="py-4 px-4 text-zinc-600 dark:text-zinc-400">
                            {p.submittedAt ? new Date(p.submittedAt).toLocaleDateString() : "--"}
                          </td>
                          <td className="py-4 px-4">
                            {p.recommendationScore !== null ? (
                              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeColor}`}>
                                <span className="h-1.5 w-1.5 rounded-full" style={dotStyle}></span>
                                {badgeLabel}
                              </span>
                            ) : (
                              <span className="text-xs text-zinc-400 dark:text-zinc-500 flex items-center gap-1.5">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing AI...
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-4 font-bold text-zinc-900 dark:text-white">
                            {p.recommendationScore !== null ? `${Math.round(p.recommendationScore * 100)}%` : "--"}
                          </td>
                          <td className="py-4 px-4 text-zinc-600 dark:text-zinc-400">
                            {p.recommendationConfidence !== null ? `${Math.round(p.recommendationConfidence * 100)}%` : "--"}
                          </td>
                          <td className="py-4 px-4 text-zinc-600 dark:text-zinc-400">
                            {p.recommendationLatencyMs !== null ? `${p.recommendationLatencyMs} ms` : "--"}
                          </td>
                          <td className="py-4 px-4 text-zinc-600 dark:text-zinc-400">
                            <span className="truncate block max-w-[15rem]" title={p.recommendationReason}>
                              {p.recommendationReason || "--"}
                            </span>
                          </td>
                          <td className="py-4 px-4">
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                              p.status === "SHORTLISTED"
                                ? "bg-green-50 text-green-700 dark:bg-green-950/20 dark:text-green-400"
                                : p.status === "REJECTED"
                                ? "bg-red-50 text-red-700 dark:bg-red-950/20 dark:text-red-400"
                                : "bg-blue-50 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400"
                            }`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="py-4 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                            <div className="flex justify-end gap-2 items-center">
                              <button
                                onClick={() => handlePreview(p.id)}
                                className="p-1.5 text-zinc-400 hover:text-primary hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition"
                                title="Preview resume document"
                              >
                                <Eye className="h-4.5 w-4.5" />
                              </button>
                              {p.recommendationScore !== null && (
                                <button
                                  onClick={() => setSelectedEvaluation(p)}
                                  className="p-1.5 text-zinc-400 hover:text-primary hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition"
                                  title="View AI Evaluation details"
                                >
                                  <Cpu className="h-4.5 w-4.5" />
                                </button>
                              )}
                              {p.status === "SUBMITTED" && p.recommendationScore !== null ? (
                                <>
                                  <button
                                    onClick={() => handleShortlist(p.id)}
                                    disabled={actionLoadingId !== null}
                                    className="px-3 py-1 text-xs font-semibold text-white bg-green-600 hover:bg-green-500 rounded-md transition disabled:opacity-50"
                                  >
                                    Shortlist
                                  </button>
                                  <button
                                    onClick={() => handleReject(p.id)}
                                    disabled={actionLoadingId !== null}
                                    className="px-3 py-1 text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 border border-zinc-200 dark:border-zinc-700 rounded-md transition disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              ) : p.status !== "SUBMITTED" ? (
                                <span className="text-xs text-zinc-400 dark:text-zinc-500 italic">Action complete</span>
                              ) : (
                                <span className="text-xs text-zinc-400 dark:text-zinc-500">Wait for AI...</span>
                              )}
                            </div>
                          </td>
                        </tr>
                        {/* Expanded details row */}
                        {isExpanded && p.recommendationScore !== null && (
                          <tr key={`details-${p.id}`} className="bg-zinc-50/50 dark:bg-zinc-900/10">
                            <td colSpan={10} className="p-6 border-b border-zinc-200 dark:border-zinc-800">
                              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 text-sm">
                                {/* Match Scores Breakdowns */}
                                <div className="space-y-4 bg-white dark:bg-zinc-900/60 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800/80">
                                  <h4 className="font-bold text-zinc-900 dark:text-white uppercase text-xs tracking-wider border-b border-zinc-100 dark:border-zinc-800 pb-2">
                                    Deterministic Match Metrics
                                  </h4>
                                  <div className="space-y-3">
                                    <div className="flex justify-between items-center text-xs">
                                      <span className="text-zinc-500">Skills Overlap (50%)</span>
                                      <span className="font-bold text-zinc-900 dark:text-white">
                                        {subScores.skillMatchScore !== null ? `${Math.round(subScores.skillMatchScore * 100)}%` : "--"}
                                      </span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs">
                                      <span className="text-zinc-500">Experience Alignment (30%)</span>
                                      <span className="font-bold text-zinc-900 dark:text-white">
                                        {subScores.experienceMatchScore !== null ? `${Math.round(subScores.experienceMatchScore * 100)}%` : "--"}
                                      </span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs">
                                      <span className="text-zinc-500">Location Match (20%)</span>
                                      <span className="font-bold text-zinc-900 dark:text-white">
                                        {subScores.locationMatchScore !== null ? `${Math.round(subScores.locationMatchScore * 100)}%` : "--"}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex justify-between items-center text-xs text-zinc-400">
                                    <span className="flex items-center gap-1">
                                      <Clock className="h-3.5 w-3.5" />
                                      AI Latency:
                                    </span>
                                    <span className="font-semibold">{p.recommendationLatencyMs || 0} ms</span>
                                  </div>
                                </div>

                                {/* Explanation text */}
                                <div className="lg:col-span-2 space-y-3 bg-white dark:bg-zinc-900/60 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800/80">
                                  <h4 className="font-bold text-zinc-900 dark:text-white uppercase text-xs tracking-wider flex items-center gap-1.5 border-b border-zinc-100 dark:border-zinc-800 pb-2">
                                    <Sparkles className="h-3.5 w-3.5 text-primary" />
                                    AI Recommendation Reason
                                  </h4>
                                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed font-medium">
                                    {p.recommendationReason || "No explanation provided."}
                                  </p>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Load More pagination for virtualization */}
            {profiles.length > displayLimit && (
              <div className="text-center pt-4">
                <button
                  onClick={loadMore}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg transition"
                >
                  Load More Candidates
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* AI Evaluation Modal */}
      {selectedEvaluation && (() => {
        const p = selectedEvaluation;
        const filename = getFilenameFromKey(p.s3Key);
        const subScores = getSubScores(p);
        
        let badgeColor = "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200";
        let badgeLabel = "Pending";
        let dotStyle = { backgroundColor: "rgb(156, 163, 175)" };
        
        if (p.recommendationScore !== null) {
          if (p.recommended === true) {
            badgeColor = "bg-green-100 text-green-800 dark:bg-green-950/30 dark:text-green-400 border border-green-200/50 dark:border-green-900/50";
            badgeLabel = "Recommended";
            dotStyle = { backgroundColor: "rgb(0, 200, 115)" };
          } else if (p.recommended === null) {
            badgeColor = "bg-yellow-100 text-yellow-800 dark:bg-yellow-950/30 dark:text-yellow-400 border border-yellow-200/50 dark:border-yellow-900/50";
            badgeLabel = "Borderline";
            dotStyle = { backgroundColor: "rgb(255, 204, 0)" };
          } else {
            badgeColor = "bg-red-100 text-red-800 dark:bg-red-950/30 dark:text-red-400 border border-red-200/50 dark:border-red-900/50";
            badgeLabel = "Not Recommended";
            dotStyle = { backgroundColor: "rgb(255, 59, 48)" };
          }
        }

        return (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSelectedEvaluation(null)}>
            <div className="bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200" onClick={(e) => e.stopPropagation()}>
              
              {/* Modal Header */}
              <div className="p-6 border-b border-zinc-150 dark:border-zinc-800/80 flex justify-between items-start">
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-primary" />
                    AI Evaluation Details
                  </h3>
                  <p className="text-xs text-zinc-550 dark:text-zinc-400 font-medium truncate max-w-xs">{filename}</p>
                </div>
                <button 
                  onClick={() => setSelectedEvaluation(null)}
                  className="p-1 rounded-md text-zinc-450 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 hover:text-zinc-750 dark:hover:text-zinc-200 transition"
                >
                  <span className="sr-only">Close</span>
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-6">
                
                {/* Recommendation Status */}
                <div className="flex justify-between items-center bg-zinc-50 dark:bg-zinc-900/50 p-4 rounded-xl border border-zinc-100 dark:border-zinc-800/60">
                  <div className="space-y-0.5">
                    <span className="text-xs text-zinc-400 dark:text-zinc-550 block font-bold uppercase tracking-wider">Recommendation</span>
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeColor}`}>
                      <span className="h-1.5 w-1.5 rounded-full" style={dotStyle}></span>
                      {badgeLabel}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-zinc-400 dark:text-zinc-550 block font-bold uppercase tracking-wider">Final Score</span>
                    <span className="text-2xl font-black text-zinc-900 dark:text-white">
                      {p.recommendationScore !== null ? `${Math.round(p.recommendationScore * 100)}%` : "--"}
                    </span>
                  </div>
                </div>

                {/* Score Breakdown Progress Bars */}
                <div className="space-y-3.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-450 dark:text-zinc-500">Evaluation Metrics</h4>
                  
                  {/* Skill Match */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-655 dark:text-zinc-400 font-medium">Skill Match (50% weight)</span>
                      <span className="font-bold text-zinc-900 dark:text-white">
                        {subScores.skillMatchScore !== null ? `${Math.round(subScores.skillMatchScore * 100)}%` : "--"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all duration-500" 
                        style={{ width: subScores.skillMatchScore !== null ? `${subScores.skillMatchScore * 100}%` : '0%' }}
                      ></div>
                    </div>
                  </div>

                  {/* Experience Match */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-655 dark:text-zinc-400 font-medium">Experience Match (30% weight)</span>
                      <span className="font-bold text-zinc-900 dark:text-white">
                        {subScores.experienceMatchScore !== null ? `${Math.round(subScores.experienceMatchScore * 100)}%` : "--"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-500 rounded-full transition-all duration-500" 
                        style={{ width: subScores.experienceMatchScore !== null ? `${subScores.experienceMatchScore * 100}%` : '0%' }}
                      ></div>
                    </div>
                  </div>

                  {/* Location Match */}
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-zinc-655 dark:text-zinc-400 font-medium">Location Match (20% weight)</span>
                      <span className="font-bold text-zinc-900 dark:text-white">
                        {subScores.locationMatchScore !== null ? `${Math.round(subScores.locationMatchScore * 100)}%` : "--"}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-teal-500 rounded-full transition-all duration-500" 
                        style={{ width: subScores.locationMatchScore !== null ? `${subScores.locationMatchScore * 100}%` : '0%' }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Reason Explanation */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-450 dark:text-zinc-500">Reasoning Details</h4>
                  <div className="bg-zinc-50 dark:bg-zinc-900/40 p-4 border border-zinc-100 dark:border-zinc-800/60 rounded-xl max-h-[12rem] overflow-y-auto">
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-line font-medium">
                      {p.recommendationReason || "No explanation reason provided."}
                    </p>
                  </div>
                </div>

              </div>

              {/* Modal Footer */}
              <div className="p-6 bg-zinc-50 dark:bg-zinc-900/20 border-t border-zinc-150 dark:border-zinc-800/80 flex justify-end gap-3">
                <button
                  onClick={() => handlePreview(p.id)}
                  className="px-4 py-2 text-xs font-bold text-zinc-705 dark:text-zinc-350 hover:bg-zinc-150 dark:hover:bg-zinc-800/85 border border-zinc-200 dark:border-zinc-800 rounded-xl transition flex items-center gap-1.5"
                >
                  <Eye className="h-4 w-4" />
                  Preview Document
                </button>
                <button
                  onClick={() => setSelectedEvaluation(null)}
                  className="px-4 py-2 text-xs font-bold text-white bg-primary hover:bg-zinc-800 rounded-xl transition"
                >
                  Close
                </button>
              </div>

            </div>
          </div>
        );
      })()}
    </div>
  );
}
