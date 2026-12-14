import { NextResponse } from "next/server";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { patientNotes, patients, users } from "@/db/schema";
import { getCurrentUser, verifyHospitalAccess } from "@/lib/auth";
import { patientNoteSchema } from "@/lib/validators";
import { isUuid } from "@/lib/slugs";
import { writeAuditLog } from "@/lib/audit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId, patientId } = await context.params;
    const access = await verifyHospitalAccess(user, hospitalId);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const db = getDb();
    const rows = await db
      .select({
        id: patientNotes.id,
        content: patientNotes.content,
        createdAt: patientNotes.createdAt,
        authorUserId: patientNotes.authorUserId,
        authorName: users.fullName,
        authorUsername: users.username,
        authorTitle: users.title,
        authorAvatarColor: users.avatarColor,
        authorAvatarUrl: users.avatarUrl,
      })
      .from(patientNotes)
      .leftJoin(users, eq(patientNotes.authorUserId, users.id))
      .where(
        and(
          eq(patientNotes.patientId, patientId),
          eq(patientNotes.hospitalId, hospitalId)
        )
      )
      .orderBy(desc(patientNotes.createdAt));

    return NextResponse.json({
      notes: rows.map((r) => ({
        id: r.id,
        content: r.content,
        createdAt: r.createdAt.toISOString(),
        authorUserId: r.authorUserId,
        authorName: r.authorName ?? "Unknown",
        authorUsername: r.authorUsername ?? "",
        authorTitle: r.authorTitle ?? null,
        authorAvatarColor: r.authorAvatarColor ?? null,
        authorAvatarUrl: r.authorAvatarUrl ?? null,
      })),
    });
  } catch (err) {
    console.error("GET patient notes error:", err);
    return NextResponse.json(
      { error: "Failed to load handoff notes" },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId, patientId } = await context.params;
    const access = await verifyHospitalAccess(user, hospitalId);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const parsed = patientNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid note" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [patient] = await db
      .select({ id: patients.id, patientName: patients.patientName })
      .from(patients)
      .where(
        and(
          eq(patients.id, patientId),
          eq(patients.hospitalId, hospitalId),
          isNull(patients.deletedAt)
        )
      )
      .limit(1);

    if (!patient) {
      return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    const [created] = await db
      .insert(patientNotes)
      .values({
        patientId,
        hospitalId,
        authorUserId: user.id,
        content: parsed.data.content,
      })
      .returning();

    await writeAuditLog({
      actorUserId: user.id,
      hospitalId,
      entityType: "PATIENT",
      entityId: patientId,
      action: "ADD_PATIENT_NOTE",
      details: {
        patientName: patient.patientName,
        preview: parsed.data.content.slice(0, 100),
      },
    });

    return NextResponse.json(
      {
        note: {
          id: created.id,
          content: created.content,
          createdAt: created.createdAt.toISOString(),
          authorUserId: user.id,
          authorName: user.fullName,
          authorUsername: user.username,
          authorTitle: user.title ?? null,
          authorAvatarColor: user.avatarColor ?? null,
          authorAvatarUrl: user.avatarUrl ?? null,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST patient note error:", err);
    return NextResponse.json(
      { error: "Failed to save handoff note" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ hospitalId: string; patientId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { hospitalId, patientId } = await context.params;
    const access = await verifyHospitalAccess(user, hospitalId);
    if (!access.allowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const noteId = new URL(request.url).searchParams.get("noteId");
    if (!noteId || !isUuid(noteId)) {
      return NextResponse.json({ error: "Valid noteId is required" }, { status: 400 });
    }

    const db = getDb();
    const [note] = await db
      .select()
      .from(patientNotes)
      .where(
        and(
          eq(patientNotes.id, noteId),
          eq(patientNotes.patientId, patientId),
          eq(patientNotes.hospitalId, hospitalId)
        )
      )
      .limit(1);

    if (!note) {
      return NextResponse.json({ error: "Note not found" }, { status: 404 });
    }

    const canDelete =
      note.authorUserId === user.id ||
      access.role === "SUPERVISOR" ||
      access.role === "SUPER_ADMIN";

    if (!canDelete) {
      return NextResponse.json(
        { error: "Only the author or a supervisor can delete this note." },
        { status: 403 }
      );
    }

    await db.delete(patientNotes).where(eq(patientNotes.id, noteId));

    await writeAuditLog({
      actorUserId: user.id,
      hospitalId,
      entityType: "PATIENT",
      entityId: patientId,
      action: "DELETE_PATIENT_NOTE",
      details: { noteId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE patient note error:", err);
    return NextResponse.json(
      { error: "Failed to delete handoff note" },
      { status: 500 }
    );
  }
}
