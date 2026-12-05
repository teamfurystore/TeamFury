import { redirect } from "next/navigation";

export default function ForgotPasswordPage() {
  // Clerk handles password recovery directly inside the sign-in widget
  redirect("/login");
}
