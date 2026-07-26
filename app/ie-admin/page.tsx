import { AdminFeedbackPanel } from "@/components/AdminFeedbackPanel";
import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false
  }
};

export default function IeAdminPage() {
  return <AdminFeedbackPanel />;
}
