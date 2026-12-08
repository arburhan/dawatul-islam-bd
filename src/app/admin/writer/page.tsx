import { redirect } from "next/navigation";

// Old address of the volunteer panel (when only writers could sign in)
export default function WriterRedirect() {
    redirect("/admin/volunteer");
}
