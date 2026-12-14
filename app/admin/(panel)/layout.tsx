import { requireAdmin } from "@/lib/auth";
import { settings } from "@/lib/content";
import { AdminShell } from "@/components/admin/shell";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAdmin();
  const site = await settings();
  return (
    <AdminShell email={user.email} site={site}>
      {children}
    </AdminShell>
  );
}
