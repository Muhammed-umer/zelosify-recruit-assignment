"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useDropzone } from "react-dropzone";
import axios from "axios";
import { 
  ArrowLeft, MapPin, Calendar, FileText, CheckCircle, AlertCircle, 
  Trash2, UploadCloud, Loader2, RefreshCw, Eye
} from "lucide-react";
import axiosInstance from "@/utils/Axios/AxiosInstance";

export default function OpeningDetails() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id;
  
  const [opening, setOpening] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Upload states
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [uploadErrors, setUploadErrors] = useState([]);

  const fetchOpeningDetails = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);
      const response = await axiosInstance.get(`/vendor/openings/${id}`);
      if (response.data?.status === "success") {
        setOpening(response.data.data);
        setProfiles(response.data.data.profiles || []);
      } else {
        throw new Error("Failed to load opening details");
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || err.message || "An error occurred while fetching details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) {
      fetchOpeningDetails();
    }
  }, [id, fetchOpeningDetails]);

  // File drop handler with direct S3 upload
  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return;
    setUploading(true);
    setUploadStatus("Requesting secure upload tokens...");
    setUploadErrors([]);

    try {
      const filenames = acceptedFiles.map((file) => file.name);
      
      // 1. Get presigned S3 URLs and encrypted tokens from backend
      const presignResponse = await axiosInstance.post(`/vendor/openings/${id}/profiles/presign`, {
        filenames,
      });

      if (presignResponse.data?.status !== "success") {
        throw new Error("Failed to secure upload permissions from the server.");
      }

      const uploadTokens = presignResponse.data.data.uploadTokens; // Array of { filename, uploadToken, uploadUrl }

      const failedUploads = [];

      // 2. Upload files in parallel directly to S3, and then register them
      await Promise.all(
        acceptedFiles.map(async (file) => {
          const sanitizeFilename = (name) => {
            return name
              .replace(/[^a-zA-Z0-9.\-_]/g, "_")
              .replace(/_{2,}/g, "_")
              .toLowerCase();
          };
          const matchToken = uploadTokens.find(
            (t) => t.filename.toLowerCase() === sanitizeFilename(file.name)
          );
          
          if (!matchToken) {
            failedUploads.push(`${file.name}: Verification token missing.`);
            return;
          }

          try {
            // A. Direct PUT upload to S3
            setUploadStatus(`Uploading: ${file.name} directly to storage...`);
            await axios.put(matchToken.uploadUrl, file, {
              headers: {
                "Content-Type": file.type || "application/pdf",
              },
            });

            // B. Register the uploaded S3 key to the database
            setUploadStatus(`Registering: ${file.name} in application...`);
            const registerResponse = await axiosInstance.post(`/vendor/openings/${id}/profiles/upload`, {
              uploadToken: matchToken.uploadToken,
            });

            if (registerResponse.data?.status !== "success") {
              throw new Error("Application registration failed.");
            }
          } catch (uploadErr) {
            console.error(`Error uploading ${file.name}:`, uploadErr);
            failedUploads.push(`${file.name}: ${uploadErr.message || "Upload failed."}`);
          }
        })
      );

      if (failedUploads.length > 0) {
        setUploadErrors(failedUploads);
      } else {
        setUploadStatus("All profiles uploaded successfully!");
        setTimeout(() => setUploadStatus(""), 3000);
      }

      // Refresh list
      await fetchOpeningDetails();
    } catch (err) {
      console.error(err);
      setUploadErrors([err.message || "An error occurred during S3 upload flow."]);
      setUploadStatus("");
    } finally {
      setUploading(false);
    }
  }, [id, fetchOpeningDetails]);

  // Dropzone hook configuration
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.presentationml.presentation": [".pptx"],
    },
    disabled: uploading,
    multiple: true,
  });

  // Handle soft deletion
  const handleDelete = async (profileId) => {
    if (!confirm("Are you sure you want to delete this profile?")) return;
    try {
      const response = await axiosInstance.delete(`/vendor/profiles/${profileId}`);
      if (response.data?.status === "success") {
        setProfiles((prev) => prev.filter((p) => p.id !== profileId));
      } else {
        alert("Failed to delete profile.");
      }
    } catch (err) {
      console.error(err);
      alert(err.response?.data?.error || "Error soft-deleting profile.");
    }
  };

  const handlePreview = async (profileId) => {
    try {
      const response = await axiosInstance.get(`/vendor/profiles/${profileId}/preview`);
      if (response.data?.status === "success" && response.data?.data?.previewUrl) {
        window.open(response.data.data.previewUrl, "_blank");
      } else {
        alert("Failed to generate preview link from storage.");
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
    const index = filenameWithTimestamp.indexOf("_");
    if (index !== -1) {
      return filenameWithTimestamp.substring(index + 1);
    }
    return filenameWithTimestamp;
  };

  if (loading && !opening) {
    return (
      <div className="p-8 space-y-6 max-w-5xl mx-auto">
        <div className="h-6 w-24 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        <div className="h-24 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
        <div className="h-48 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse"></div>
      </div>
    );
  }

  if (error || !opening) {
    return (
      <div className="p-8 max-w-5xl mx-auto space-y-4">
        <Link href="/vendor/openings" className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200">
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
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      {/* Header Back Button */}
      <div>
        <Link
          href="/vendor/openings"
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
            <span className="text-xs text-zinc-400 dark:text-zinc-500 block uppercase font-bold tracking-wider">Hiring Manager</span>
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mt-1 block">
              {opening.hiringManagerName}
            </span>
          </div>
          <div>
            <span className="text-xs text-zinc-400 dark:text-zinc-500 block uppercase font-bold tracking-wider">Required Experience</span>
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 mt-1 block">
              {opening.experienceMin} to {opening.experienceMax || "Any"} Years
            </span>
          </div>
        </div>

        {opening.requiredSkills && opening.requiredSkills.length > 0 && (
          <div className="pt-2">
            <span className="text-xs text-zinc-400 dark:text-zinc-500 block uppercase font-bold tracking-wider mb-2">Required Skills</span>
            <div className="flex flex-wrap gap-2">
              {opening.requiredSkills.map((skill, index) => (
                <span key={index} className="inline-flex items-center rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                  {skill}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Upload Resumes Section */}
      <div className="bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-6">
        <div>
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Submit Profiles</h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Drag and drop multiple candidate resumes (PDF or PPTX format) to upload.
          </p>
        </div>

        {/* Dropzone area */}
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition duration-200 ${
            isDragActive 
              ? "border-primary bg-primary/5 dark:bg-primary/5" 
              : "border-zinc-300 dark:border-zinc-700 hover:border-zinc-400 dark:hover:border-zinc-600 bg-zinc-50/50 dark:bg-zinc-950/20"
          }`}
        >
          <input {...getInputProps()} />
          <UploadCloud className="h-10 w-10 text-zinc-400 dark:text-zinc-500 mx-auto mb-3" />
          {isDragActive ? (
            <p className="text-sm text-primary font-medium">Drop the files here...</p>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                Drag & drop candidate resumes here, or click to browse
              </p>
              <p className="text-xs text-zinc-400 dark:text-zinc-500">Supports PDF & PPTX formats</p>
            </div>
          )}
        </div>

        {/* Upload Status / Progress info */}
        {uploading && (
          <div className="flex items-center gap-3 p-4 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{uploadStatus}</span>
          </div>
        )}

        {/* Upload Errors */}
        {uploadErrors.length > 0 && (
          <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl space-y-1.5">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-400 text-sm font-semibold">
              <AlertCircle className="h-4 w-4" />
              <span>Some uploads failed:</span>
            </div>
            <ul className="list-disc list-inside text-xs text-red-600 dark:text-red-400 space-y-1 pl-1">
              {uploadErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Submitted candidates list */}
      <div className="bg-white dark:bg-zinc-900/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Submitted Candidates ({profiles.length})</h2>
          <button 
            onClick={fetchOpeningDetails} 
            className="p-2 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900 transition"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {profiles.length === 0 ? (
          <div className="text-center py-12 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50/30 dark:bg-zinc-950/10">
            <FileText className="h-10 w-10 text-zinc-400 dark:text-zinc-600 mx-auto mb-3" />
            <h4 className="text-sm font-medium text-zinc-900 dark:text-white">No submissions yet</h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto mt-1">
              Drop resumes above to start submitting candidates for this role.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-xs text-zinc-400 dark:text-zinc-500 uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Candidate Document</th>
                  <th className="py-3 px-4 font-semibold">Submitted On</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((profile) => (
                  <tr key={profile.id} className="border-b border-zinc-100 dark:border-zinc-800/50 hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30 transition text-sm">
                    <td className="py-3.5 px-4 font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-2.5">
                      <FileText className="h-4 w-4 text-zinc-400" />
                      <span className="truncate max-w-xs">{getFilenameFromKey(profile.s3Key)}</span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-500 dark:text-zinc-400">
                      {new Date(profile.submittedAt).toLocaleDateString()} at {new Date(profile.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        profile.status === "SHORTLISTED"
                          ? "bg-green-100 dark:bg-green-950/30 text-green-800 dark:text-green-400"
                          : profile.status === "REJECTED"
                          ? "bg-red-100 dark:bg-red-950/30 text-red-800 dark:text-red-400"
                          : "bg-blue-100 dark:bg-blue-950/30 text-blue-800 dark:text-blue-400"
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${
                          profile.status === "SHORTLISTED"
                            ? "bg-green-600 dark:bg-green-400"
                            : profile.status === "REJECTED"
                            ? "bg-red-600 dark:bg-red-400"
                            : "bg-blue-600 dark:bg-blue-400"
                        }`}></span>
                        {profile.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right flex justify-end items-center gap-2">
                      <button
                        onClick={() => handlePreview(profile.id)}
                        className="p-1.5 text-zinc-400 hover:text-primary hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md transition"
                        title="Preview profile"
                      >
                        <Eye className="h-4.5 w-4.5" />
                      </button>
                      {profile.status === "SUBMITTED" && (
                        <button
                          onClick={() => handleDelete(profile.id)}
                          className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-md transition"
                          title="Soft delete profile"
                        >
                          <Trash2 className="h-4.5 w-4.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
