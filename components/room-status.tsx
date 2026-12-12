import { Wrench } from "lucide-react";
import { translate, type Locale } from "@/lib/i18n";

export function RoomStatus({ status, locale = "en" }: { status: "available" | "maintenance"; locale?: Locale }) {
  const available = status === "available";
  return (
    <span className={available
      ? "inline-flex items-center gap-2 rounded-full bg-rose-soft px-3 py-1 text-xs font-medium text-rose-strong"
      : "inline-flex items-center gap-2 rounded-full bg-rose-pale px-3 py-1 text-xs font-medium text-rose-strong"}>
      <span className={available ? "size-1.5 rounded-full bg-forest" : "size-1.5 rounded-full bg-destructive"} />
      {available ? translate(locale, "Available") : <><Wrench size={12} aria-hidden="true" /> {translate(locale, "Maintenance")}</>}
    </span>
  );
}
