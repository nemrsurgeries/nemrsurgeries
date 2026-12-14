"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ClipboardList,
  Mail,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCog,
  Users,
} from "lucide-react";
import type { HospitalTeamMember } from "@/lib/team-query";
import { formatDoctorCaseRole } from "@/lib/constants";
import { UserAvatar } from "@/components/UserAvatar";

function formatWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/[^\d]/g, "");
  return `https://wa.me/${digits}`;
}

export function HospitalTeamClient({
  hospitalName,
  hospitalSlug,
  currentUserId,
  currentUserNeedsProfile,
  members,
}: {
  hospitalName: string;
  hospitalSlug: string;
  currentUserId: string;
  currentUserNeedsProfile: boolean;
  members: HospitalTeamMember[];
}) {
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | "SUPERVISOR" | "DOCTOR">("");

  const counts = useMemo(() => {
    let supervisors = 0;
    let doctors = 0;
    for (const m of members) {
      if (m.role === "SUPERVISOR") supervisors += 1;
      else doctors += 1;
    }
    return { total: members.length, supervisors, doctors };
  }, [members]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter && m.role !== roleFilter) return false;
      if (!query) return true;
      const hay = [
        m.fullName,
        m.username,
        m.title,
        m.subspecialty,
        m.email,
        m.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(query);
    });
  }, [members, q, roleFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href={`/hospitals/${hospitalSlug}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16325c] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to {hospitalName}
          </Link>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
            <Users className="w-6 h-6 text-[#16325c] shrink-0" />
            Hospital Team Directory
          </h1>
          <p className="text-xs sm:text-sm text-slate-600">
            Orthopedic surgeons, supervisors, and residents assigned to{" "}
            <span className="font-semibold text-slate-800">{hospitalName}</span>.
          </p>
        </div>

        {/* Role filter pills */}
        <div className="inline-flex items-center gap-1 rounded-xl bg-white p-1 border border-slate-200 shadow-xs self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setRoleFilter("")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              roleFilter === ""
                ? "bg-[#16325c] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            All ({counts.total})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter("SUPERVISOR")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              roleFilter === "SUPERVISOR"
                ? "bg-[#16325c] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Supervisors ({counts.supervisors})
          </button>
          <button
            type="button"
            onClick={() => setRoleFilter("DOCTOR")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
              roleFilter === "DOCTOR"
                ? "bg-[#16325c] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Doctors ({counts.doctors})
          </button>
        </div>
      </div>

      {/* Gentle prompt to complete own profile */}
      {currentUserNeedsProfile && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-sky-900">
            <UserCog className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
            <span>
              Add your clinical title, subspecialty, and phone/WhatsApp in your
              profile so colleagues can reach you easily.
            </span>
          </div>
          <Link
            href="/profile"
            className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-lg bg-[#16325c] hover:bg-[#1d4278] text-white text-xs font-semibold transition shrink-0"
          >
            Complete My Profile
          </Link>
        </div>
      )}

      {/* Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name, title, subspecialty, or contact..."
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#16325c]/30 focus:border-[#16325c]"
          />
        </div>
      </div>

      {/* Directory Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center space-y-2">
          <Users className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">
            {members.length === 0
              ? "No team members assigned to this hospital yet."
              : "No colleagues match your search."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((member) => {
            const isMe = member.userId === currentUserId;
            const defaultRoleLabel = formatDoctorCaseRole(
              member.defaultDoctorRole
            );
            const hasContact = Boolean(member.phone || member.email);

            return (
              <div
                key={member.userId}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start gap-3.5">
                    <UserAvatar
                      fullName={member.fullName}
                      username={member.username}
                      avatarUrl={member.avatarUrl}
                      avatarColor={member.avatarColor}
                      className="w-12 h-12 rounded-xl text-base"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-base font-bold text-slate-900 truncate">
                          {member.fullName}
                        </h2>
                        {isMe && (
                          <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-sky-100 text-sky-800">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 font-mono truncate">
                        @{member.username}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                            member.role === "SUPERVISOR"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {member.role === "SUPERVISOR" && (
                            <ShieldCheck className="w-3 h-3" />
                          )}
                          {member.role}
                        </span>
                        {member.title && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-800">
                            <Stethoscope className="w-3 h-3" />
                            {member.title}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {(member.subspecialty || defaultRoleLabel) && (
                    <div className="text-xs text-slate-600 space-y-1">
                      {member.subspecialty && (
                        <div>
                          <span className="text-slate-400">Subspecialty: </span>
                          <span className="font-medium text-slate-800">
                            {member.subspecialty}
                          </span>
                        </div>
                      )}
                      {defaultRoleLabel && (
                        <div>
                          <span className="text-slate-400">Typical Role: </span>
                          <span className="font-medium text-slate-800">
                            {defaultRoleLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {member.bio && (
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {member.bio}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <ClipboardList className="w-3.5 h-3.5 text-slate-400" />
                      {member.casesInHospital} case
                      {member.casesInHospital === 1 ? "" : "s"} logged here
                    </span>
                  </div>

                  {hasContact ? (
                    <div className="flex flex-wrap items-center gap-2">
                      {member.phone && (
                        <>
                          <a
                            href={`tel:${member.phone}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                          >
                            <Phone className="w-3.5 h-3.5 text-[#16325c]" />
                            Call
                          </a>
                          <a
                            href={formatWhatsAppUrl(member.phone)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                        </>
                      )}
                      {member.email && (
                        <a
                          href={`mailto:${member.email}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#16325c]" />
                          Email
                        </a>
                      )}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-400 italic">
                      No contact details added yet
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
