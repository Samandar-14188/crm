"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CalendarClock,
  Eye,
  EyeOff,
  Lock,
  Phone,
  Send,
  Sparkles,
  Wallet,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  SUPPORT_TELEGRAM_HANDLE,
  buildSupportTelegramUrl,
} from "@/lib/support";

const FEATURE_CARDS = [
  {
    icon: CalendarClock,
    title: "30 daqiqalik jadval",
    description:
      "Xonalar va o'qituvchilar kesimida to'qnashuvsiz, vizual dars jadvali.",
  },
  {
    icon: Wallet,
    title: "Avtomatik kassa va oylik",
    description:
      "To'lovlar, qarzdorlik va o'qituvchi maoshlarini soniyalar ichida hisoblang.",
  },
  {
    icon: Send,
    title: "Ota-onalarga Telegram xabar",
    description:
      "Davomat va to'lov holati haqida avtomatik Telegram bildirishnomalar.",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubscriptionError, setIsSubscriptionError] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleDemoFill = () => {
    setPhone("+998901234567");
    setPassword("123456");
    setError("");
    setIsSubscriptionError(false);
    toast.success("Demo (Owner) ma'lumotlari to'ldirildi");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubscriptionError(false);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        const msg = data.error || "Xatolik yuz berdi";
        setError(msg);
        setIsSubscriptionError(
          res.status === 403 || data?.code === "SUBSCRIPTION_EXPIRED"
        );
        toast.error(msg);
        return;
      }

      toast.success("Tizimga muvaffaqiyatli kirdingiz");
      const targetPath =
        data?.user?.role === "SUPER_ADMIN" ? "/super-admin" : "/";
      router.push(targetPath);
      router.refresh();
    } catch {
      const msg = "Serverga ulanib bo'lmadi";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col lg:flex-row bg-background">
      {/* Left Brand Showcase (45% on desktop) */}
      <div className="relative hidden lg:flex lg:w-[45%] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#0E2E56] to-[#071931] p-10 xl:p-12 text-white">
        {/* Subtle dot-grid pattern */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        {/* Ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-[#F5B800]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-[#0277BD]/25 blur-3xl"
        />

        {/* Brand Logo */}
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#F5B800]/40 bg-[#F5B800]/15 text-[#F5B800] shadow-sm">
            <Building2 className="h-6 w-6" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight text-white">
              EduCRM
            </span>
            <p className="text-xs font-medium text-slate-300/80">
              Education Management SaaS
            </p>
          </div>
        </div>

        {/* Hero Headline + Feature Cards */}
        <div className="relative z-10 my-auto space-y-6 py-8">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5B800]/30 bg-[#F5B800]/10 px-3 py-1 text-xs font-semibold text-[#F5B800]">
              <Sparkles className="h-3.5 w-3.5" />
              Sotuvga tayyor Premium tizim
            </span>
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white xl:text-4xl">
              EduCRM — O&apos;quv markazingizni bitta tizimda boshqaring
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Filiallar, guruhlar, davomat, kassa va o&apos;qituvchi maoshlarini
              yagona zamonaviy boshqaruv panelida nazorat qiling.
            </p>
          </div>

          <div className="space-y-3">
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-sm transition-colors hover:bg-white/10"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5B800]/15 text-[#F5B800]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white">
                      {card.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-300/90">
                      {card.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer note */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>© 2026 EduCRM Platform</span>
          <span>Multi-tenant • Cloud Ready</span>
        </div>
      </div>

      {/* Right Login Form (55% on desktop, 100% on mobile) */}
      <div className="relative flex flex-1 lg:w-[55%] flex-col items-center justify-center bg-background px-4 py-10 sm:px-8 dark:bg-[#0B1120]">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-md space-y-6">
          {/* Mobile-only compact brand header */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#0B2545] text-[#F5B800] shadow-sm dark:bg-[#2563EB]/20 dark:text-[#60A5FA]">
              <Building2 className="h-6 w-6" />
            </div>
            <span className="text-xl font-bold tracking-tight text-[#0B2545] dark:text-white">
              EduCRM
            </span>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-lg sm:p-8 dark:border-[#1E293B] dark:bg-[#131C31]">
            <div className="mb-6 space-y-1.5">
              <h2 className="text-2xl font-bold tracking-tight text-[#0B2545] dark:text-white">
                Tizimga kirish
              </h2>
              <p className="text-sm text-muted-foreground">
                Hisobingizga kirish uchun telefon raqami va parolingizni kiriting.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Telefon raqami</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+998 90 123 45 67"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-10 pl-9 tabular-nums"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password">Parol</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-10 pr-10 pl-9"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    aria-label={
                      showPassword ? "Parolni yashirish" : "Parolni ko'rsatish"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div className="space-y-1.5 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                  <p>{error}</p>
                  {isSubscriptionError && (
                    <a
                      href={buildSupportTelegramUrl(
                        "Assalomu alaykum, markaz obunasini uzaytirish bo'yicha murojaat qilmoqdaman."
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>
                        Texnik yordam ({SUPPORT_TELEGRAM_HANDLE})
                      </span>
                    </a>
                  )}
                </div>
              )}

              <Button
                type="submit"
                className="h-10 w-full gap-2 font-semibold"
                disabled={loading}
              >
                <span>{loading ? "Kirilmoqda..." : "Kirish"}</span>
                {!loading && <ArrowRight className="h-4 w-4" />}
              </Button>
            </form>

            <div className="mt-6 border-t border-border pt-5">
              <div className="flex flex-col items-center justify-between gap-2.5 rounded-xl border border-dashed border-border bg-muted/40 p-3 sm:flex-row">
                <div className="text-center sm:text-left">
                  <p className="text-xs font-medium text-foreground">
                    Sinov hisobi mavjud
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    +998901234567 • Owner
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleDemoFill}
                  className="shrink-0 gap-1.5 text-xs font-semibold"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#F5B800]" />
                  Demo (Owner) to&apos;ldirish
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
