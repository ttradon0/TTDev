import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock3, UsersRound } from "lucide-react";
import { notFound } from "next/navigation";
import { CancelBookingButton } from "@/components/cancel-booking-button";
import { Button } from "@/components/ui/button";
import { listAdminBookings } from "@/lib/queries";
import { bangkokDateLabel, bangkokTime, formatDuration, formatRange } from "@/lib/time";
import { requireRole } from "@/lib/auth";
import { translate } from "@/lib/i18n";
import { getLocale } from "@/lib/locale-server";

export default async function AdminBookingDetailPage({ params }: { params: Promise<{ bookingId: string }> }) {
  const [user, locale] = await Promise.all([requireRole("admin"), getLocale()]);
  const t = (text: string) => translate(locale, text);
  const { bookingId } = await params;
  const bookings = await listAdminBookings(user.supabase);
  const booking = bookings.find((item) => item.id === bookingId);
  if (!booking) notFound();
  const duration = Math.round((new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime()) / 60_000);

  return (
    <div className="mx-auto max-w-4xl">
      <Button asChild variant="ghost" className="-ml-3 mb-6 rounded-full text-muted-foreground hover:text-forest">
        <Link href="/admin/bookings"><ArrowLeft className="mr-2" size={15} /> {t("Back to bookings")}</Link>
      </Button>
      <section className="overflow-hidden rounded-[2rem] border border-line bg-card">
        <div className="border-b border-rose-soft bg-rose-pale px-6 py-8 text-ink sm:px-9">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-forest">{t("Booking details")}</p>
              <h1 className="mt-2 font-heading text-4xl tracking-[-0.035em]">{booking.room_name_snapshot}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{booking.details?.meeting_name ?? t("Meeting")}</p>
            </div>
            <span className={"rounded-full px-3 py-1.5 text-xs capitalize " + (booking.status === "confirmed" ? "bg-rose-soft text-rose-strong" : "bg-muted text-muted-foreground")}>{t(booking.status === "confirmed" ? "Confirmed" : "Cancelled")}</span>
          </div>
        </div>
        <div className="grid gap-8 p-6 sm:grid-cols-2 sm:p-9">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("Schedule")}</p>
            <div className="mt-4 space-y-4">
              <Detail icon={CalendarDays} label={t("Date")} value={bangkokDateLabel(booking.starts_at, locale)} />
              <Detail icon={Clock3} label={t("Time")} value={formatRange(booking.starts_at, booking.ends_at) + " · " + formatDuration(duration, locale)} />
              <Detail icon={UsersRound} label={t("People")} value={String(booking.details?.attendee_count ?? "—")} />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("Booked by")}</p>
            <div className="mt-4 rounded-2xl bg-cream p-4">
              <p className="font-medium">{booking.student?.display_name ?? booking.details?.guest_name ?? t("Guest")}</p>
              <p className="mt-1 text-sm text-muted-foreground">{booking.student?.email ?? t("Public booking")}</p>
            </div>
            {booking.status === "cancelled" && (
              <div className="mt-4 rounded-2xl border border-line p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">{t("Cancellation record")}</p>
                <p className="mt-2 text-sm">{t("Cancelled ")}{booking.details?.cancelled_at ? bangkokDateLabel(booking.details.cancelled_at, locale) + t(" at ") + bangkokTime(booking.details.cancelled_at) : t("by an administrator or guest")}.</p>
              </div>
            )}
          </div>
        </div>
        {booking.status === "confirmed" && (
          <div className="flex flex-col justify-between gap-4 border-t border-line bg-cream/60 px-6 py-5 sm:flex-row sm:items-center sm:px-9">
            <p className="max-w-lg text-sm text-muted-foreground">{t("Admin cancellation is available at any time and releases the room immediately.")}</p>
            <CancelBookingButton bookingId={booking.id} canCancel admin locale={locale} />
          </div>
        )}
      </section>
    </div>
  );
}

function Detail({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-9 items-center justify-center rounded-full bg-cream text-forest"><Icon size={16} /></span>
      <div><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p><p className="mt-1 text-sm font-medium">{value}</p></div>
    </div>
  );
}
