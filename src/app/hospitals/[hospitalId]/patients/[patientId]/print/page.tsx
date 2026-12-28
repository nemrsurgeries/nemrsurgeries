import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { buildPaperFileName } from "@/lib/paper-labels";
import { loadPatientPaper } from "@/lib/patient-paper";
import { PatientPaperPdfView } from "@/components/PatientPaperPdfView";

interface PageProps {
  params: Promise<{ hospitalId: string; patientId: string }>;
}

// Browsers use the page title as the file name for "Save as PDF".
export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { hospitalId, patientId } = await params;
  const paper = await loadPatientPaper(hospitalId, patientId);
  if (paper.error) return {};
  return { title: buildPaperFileName(paper.patient.patientName) };
}

export default async function PatientPaperPdfPage({ params }: PageProps) {
  const { hospitalId, patientId } = await params;
  const paper = await loadPatientPaper(hospitalId, patientId);
  if (paper.error === "unauthorized") redirect("/login");
  if (paper.error === "forbidden") redirect("/hospitals");
  if (paper.error) notFound();

  const { hospital, patient, patientSlug, attachments, user } = paper;
  return (
    <PatientPaperPdfView
      hospitalId={hospital.id}
      hospitalSlug={hospital.slug || hospital.id}
      patientSlug={patientSlug}
      hospitalName={hospital.name}
      hospitalLocation={hospital.location}
      patient={patient}
      attachments={attachments}
      preparedBy={user.fullName}
    />
  );
}
