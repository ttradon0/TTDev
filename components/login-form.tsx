"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loginSchema, type LoginInput } from "@/lib/validation";
import { signIn } from "@/app/actions";
import { translate, type Locale } from "@/lib/i18n";

type LoginFormProps = {
  demoEmail?: string;
  demoPassword?: string;
  locale: Locale;
};

export function LoginForm({ demoEmail = "", demoPassword = "", locale }: LoginFormProps) {
  const t = (text: string) => translate(locale, text);
  const [message, setMessage] = useState("");
  const [pending, startTransition] = useTransition();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: demoEmail,
      password: demoPassword,
    },
  });

  const submit = handleSubmit((values) => {
    setMessage("");
    startTransition(async () => {
      const result = await signIn(values);
      if (!result.ok) setMessage(t(result.message));
    });
  });

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="email">{t("Administrator email")}</label>
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} aria-hidden="true" />
          <Input id="email" type="email" autoComplete="username" placeholder="you@university.edu" className="h-12 rounded-xl border-line bg-paper pl-11" aria-invalid={Boolean(errors.email)} {...register("email")} />
        </div>
        {errors.email && <p className="mt-1.5 text-xs text-destructive">{t(errors.email.message ?? "")}</p>}
      </div>
      <div>
        <label className="mb-2 block text-sm font-medium" htmlFor="password">{t("Password")}</label>
        <div className="relative">
          <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={17} aria-hidden="true" />
          <Input id="password" type="password" autoComplete="current-password" placeholder={t("Your password")} className="h-12 rounded-xl border-line bg-paper pl-11" aria-invalid={Boolean(errors.password)} {...register("password")} />
        </div>
        {errors.password && <p className="mt-1.5 text-xs text-destructive">{t(errors.password.message ?? "")}</p>}
      </div>
      {message && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">{message}</p>}
      <Button type="submit" disabled={pending} className="h-12 w-full rounded-full bg-forest text-paper hover:bg-forest/90">
        {pending ? t("Opening admin workspace…") : t("Continue to admin workspace")}
        {!pending && <ArrowRight className="ml-2" size={16} aria-hidden="true" />}
      </Button>
      {demoEmail && demoPassword && (
        <div className="rounded-xl border border-forest/15 bg-cream/70 px-4 py-3 text-sm">
          <p className="mb-2 font-medium text-forest">{t("Demo administrator credentials")}</p>
          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
            <p>{t("Email: ")}<span className="font-medium text-ink">{demoEmail}</span></p>
            <p>{t("Password: ")}<span className="font-medium text-ink">{demoPassword}</span></p>
          </div>
        </div>
      )}
      <p className="text-center text-xs leading-5 text-muted-foreground">{t("Public visitors do not need an account to book a room.")}</p>
    </form>
  );
}
