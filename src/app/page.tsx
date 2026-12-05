import { redirect } from "next/navigation";
import { getCurrentUser, getUserHospitals } from "@/lib/auth";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.isSuperAdmin) {
    redirect("/admin");
  }

  const hospitals = await getUserHospitals(user);
  if (hospitals.length === 1) {
    redirect(`/hospitals/${hospitals[0].hospitalSlug || hospitals[0].hospitalId}`);
  }

  redirect("/hospitals");
}
