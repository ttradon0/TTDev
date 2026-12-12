import { AppShell } from "@/components/app-shell";
import { requireRole } from "@/lib/auth";
import { getLocale } from "@/lib/locale-server";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [user, locale] = await Promise.all([requireRole("admin"), getLocale()]);
  return <AppShell profile={user.profile} admin locale={locale}>{children}</AppShell>;
}
