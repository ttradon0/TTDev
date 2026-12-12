import { setLanguage } from "@/app/actions";
import type { Locale } from "@/lib/i18n";

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  return (
    <form action={setLanguage} aria-label={locale === "th" ? "เลือกภาษา" : "Language"}>
      <div className="flex items-center rounded-full border border-line bg-white p-1 text-xs">
        <button
          type="submit"
          name="locale"
          value="th"
          aria-pressed={locale === "th"}
          className={"rounded-full px-2.5 py-1.5 transition " + (locale === "th" ? "bg-forest text-white" : "text-muted-foreground hover:text-forest")}
        >
          ไทย
        </button>
        <button
          type="submit"
          name="locale"
          value="en"
          aria-pressed={locale === "en"}
          className={"rounded-full px-2.5 py-1.5 transition " + (locale === "en" ? "bg-forest text-white" : "text-muted-foreground hover:text-forest")}
        >
          EN
        </button>
      </div>
    </form>
  );
}
