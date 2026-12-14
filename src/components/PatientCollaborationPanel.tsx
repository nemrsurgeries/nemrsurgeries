"use client";

import { useState } from "react";
import {
  History,
  Loader2,
  MessageSquareText,
  Send,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { UserAvatar } from "@/components/UserAvatar";

export interface PatientNoteItem {
  id: string;
  content: string;
  createdAt: string;
  authorUserId: string | null;
  authorName: string;
  authorUsername: string;
  authorTitle: string | null;
  authorAvatarColor: string | null;
  authorAvatarUrl?: string | null;
}

export interface PatientActivityItem {
  id: string;
  action: string;
  entityType: string;
  details: Record<string, unknown>;
  createdAt: string;
  actorName: string;
  actorTitle: string | null;
  actorAvatarColor: string | null;
}

const ACTION_LABELS: Record<string, string> = {
  CREATE_PATIENT: "Created patient profile",
  UPDATE_PATIENT: "Updated clinical profile",
  DELETE_PATIENT: "Moved patient to trash",
  RESTORE_PATIENT: "Restored patient from trash",
  UPLOAD_ATTACHMENT: "Uploaded clinical attachment",
  DELETE_ATTACHMENT: "Removed attachment",
  ADD_PATIENT_NOTE: "Added a handoff note",
  DELETE_PATIENT_NOTE: "Deleted a handoff note",
};

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function PatientCollaborationPanel({
  hospitalId,
  patientId,
  currentUserId,
  canModerateNotes,
  initialNotes,
  initialActivity,
}: {
  hospitalId: string;
  patientId: string;
  currentUserId: string;
  canModerateNotes: boolean;
  initialNotes: PatientNoteItem[];
  initialActivity: PatientActivityItem[];
}) {
  const [tab, setTab] = useState<"notes" | "activity">("notes");
  const [notes, setNotes] = useState<PatientNoteItem[]>(initialNotes);
  const [activity, setActivity] = useState<PatientActivityItem[]>(initialActivity);
  const [draft, setDraft] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshingActivity, setRefreshingActivity] = useState(false);

  async function refreshActivity() {
    setRefreshingActivity(true);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${patientId}/activity`
      );
      if (res.ok) {
        const data = await res.json();
        setActivity(data.activity || []);
      }
    } finally {
      setRefreshingActivity(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${patientId}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: trimmed }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not add note.");
        return;
      }
      setNotes((prev) => [data.note, ...prev]);
      setDraft("");
      toast.success("Handoff note added.");
      void refreshActivity();
    } catch {
      toast.error("Network error while posting note.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteNote(noteId: string) {
    setDeletingId(noteId);
    try {
      const res = await fetch(
        `/api/hospitals/${hospitalId}/patients/${patientId}/notes?noteId=${encodeURIComponent(
          noteId
        )}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Could not delete note.");
        return;
      }
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      toast.success("Note removed.");
      void refreshActivity();
    } catch {
      toast.error("Network error while deleting note.");
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section
      id="sec-notes"
      className="scroll-mt-32 mt-6 mb-24 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden no-print"
    >
      {/* Tabs Header */}
      <div className="bg-[#16325c]/5 border-b border-slate-200 px-4 sm:px-5 py-2.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTab("notes")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === "notes"
                ? "bg-[#16325c] text-white"
                : "text-slate-600 hover:bg-slate-200/70 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <MessageSquareText className="w-4 h-4" />
            Team Handoff Notes
            <span
              className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                tab === "notes"
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {notes.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("activity");
              void refreshActivity();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === "activity"
                ? "bg-[#16325c] text-white"
                : "text-slate-600 hover:bg-slate-200/70 dark:hover:bg-white/10 dark:hover:text-white"
            }`}
          >
            <History className="w-4 h-4" />
            Activity Timeline
            <span
              className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                tab === "activity"
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {activity.length}
            </span>
          </button>
        </div>
      </div>

      {/* Tab 1: Team Handoff Notes */}
      {tab === "notes" && (
        <div className="p-4 sm:p-5 space-y-5">
          <form onSubmit={handleAddNote} className="space-y-2.5">
            <textarea
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Add a handoff note for the team (e.g., 'Anesthesia requested repeat Echo before Tuesday' or 'Implant tray confirmed')..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c] resize-y"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                Visible to all team members assigned to this hospital
              </span>
              <button
                type="submit"
                disabled={submitting || !draft.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16325c] hover:bg-[#1d4278] text-white text-xs sm:text-sm font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Post Note
              </button>
            </div>
          </form>

          {notes.length === 0 ? (
            <div className="text-center py-6 text-xs sm:text-sm text-slate-500">
              No handoff notes yet. Post an update above to coordinate with your
              surgical team.
            </div>
          ) : (
            <div className="space-y-3">
              {notes.map((note) => {
                const canDelete =
                  note.authorUserId === currentUserId || canModerateNotes;

                return (
                  <div
                    key={note.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 flex items-start gap-3"
                  >
                    <UserAvatar
                      fullName={note.authorName}
                      username={note.authorUsername}
                      avatarUrl={note.authorAvatarUrl}
                      avatarColor={note.authorAvatarColor}
                      className="w-8 h-8 rounded-lg text-xs mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-x-2 text-xs">
                          <span className="font-bold text-slate-900">
                            {note.authorName}
                          </span>
                          {note.authorTitle && (
                            <span className="text-slate-500">
                              {note.authorTitle}
                            </span>
                          )}
                          <span className="text-slate-400">
                            • {formatDateTime(note.createdAt)}
                          </span>
                        </div>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingId === note.id}
                            onClick={() => handleDeleteNote(note.id)}
                            title="Delete note"
                            className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === note.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                      <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {note.content}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Activity Timeline */}
      {tab === "activity" && (
        <div className="p-4 sm:p-5">
          {refreshingActivity && activity.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading activity history...
            </div>
          ) : activity.length === 0 ? (
            <div className="text-center py-6 text-xs sm:text-sm text-slate-500">
              No recorded activity events for this patient yet.
            </div>
          ) : (
            <ol className="relative border-l border-slate-200 ml-3 space-y-4">
              {activity.map((item) => {
                const label =
                  ACTION_LABELS[item.action] ??
                  item.action.replace(/_/g, " ").toLowerCase();
                const preview =
                  typeof item.details?.preview === "string"
                    ? item.details.preview
                    : null;
                return (
                  <li key={item.id} className="pl-5 relative">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#16325c] ring-4 ring-white absolute -left-[5.5px] top-1.5" />
                    <div className="text-xs sm:text-sm text-slate-800">
                      <span className="font-semibold text-slate-900">
                        {item.actorName}
                      </span>{" "}
                      <span className="text-slate-600">{label}</span>
                    </div>
                    {preview && (
                      <p className="text-xs text-slate-500 mt-0.5 italic truncate max-w-xl">
                        &ldquo;{preview}&rdquo;
                      </p>
                    )}
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {formatDateTime(item.createdAt)}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
