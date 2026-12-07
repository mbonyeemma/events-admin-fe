import { useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Copy, Download, Lock, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { BrandMark, BrandName } from "@/components/Layout";
import { Button, Input, Label } from "@/components/ui";
import { adminLogin, adminVerify, type AdminLoginStep, type AdminSignedIn } from "@/services/admin";

/** "ABCD EFGH …": the setup key in groups of four, easier to type. */
const grouped = (key: string) => key.replace(/(.{4})/g, "$1 ").trim();

/** Recovery codes: copy or save them as a text file. */
export function RecoveryCodes({ codes }: { codes: string[] }) {
  const text = `GatePass Admin recovery codes\nEach one signs you in once if you lose your phone.\n\n${codes.join("\n")}\n`;
  return (
    <div className="space-y-3">
      <ul className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-4 font-mono text-[15px] tabular-nums text-foreground">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigator.clipboard.writeText(text).then(() => toast.success("Copied."), () => toast.error("Couldn't copy."))}
        >
          <Copy className="h-4 w-4" /> Copy
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
            a.download = "gatepass-admin-recovery-codes.txt";
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          <Download className="h-4 w-4" /> Download
        </Button>
      </div>
    </div>
  );
}

function Heading({ title, text, onBack }: { title: ReactNode; text?: ReactNode; onBack?: () => void }) {
  return (
    <div>
      {onBack && (
        <button type="button" onClick={onBack} className="-ml-1 mb-4 flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      )}
      <h2 className="headline text-[40px] leading-none">{title}</h2>
      {text && <div className="mt-2 text-muted-foreground">{text}</div>}
    </div>
  );
}

/**
 * Admin sign-in: email and password, then the code from an authenticator app (Google Authenticator
 * or similar). The first time, the app is set up from a QR code and recovery codes are shown once.
 */
export default function Login() {
  const { signIn, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState<AdminLoginStep | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [saved, setSaved] = useState<AdminSignedIn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  const enter = (data: AdminSignedIn) => {
    signIn(data);
    if (data.recoveryCodesLeft !== undefined) {
      toast.warning(`Recovery code used. ${data.recoveryCodesLeft} left. Lost your phone? Settings → Move to a new phone.`, { duration: 10000 });
    }
    const from = (location.state as { from?: string } | null)?.from;
    navigate(from && from !== "/login" ? from : "/", { replace: true });
  };

  const run = async (work: () => Promise<void>) => {
    setError(null);
    setLoading(true);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const res = await adminLogin(email.trim(), password);
      setChallenge(res.data!);
      setCode("");
      setUseRecovery(false);
    });
  };

  const submitCode = (e: FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    void run(async () => {
      const res = await adminVerify(challenge.challengeToken, code);
      const data = res.data!;
      if (data.recoveryCodes?.length) setSaved(data);
      else enter(data);
    });
  };

  const back = () => {
    setChallenge(null);
    setCode("");
    setError(null);
  };

  const errorBox = error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{error}</p>;
  const codeField = (
    <div className="space-y-1.5">
      <Label htmlFor="code">{useRecovery ? "Recovery code" : "6-digit code"}</Label>
      <Input
        id="code"
        className="h-12 text-center font-mono text-xl tracking-[0.3em]"
        inputMode={useRecovery ? "text" : "numeric"}
        autoComplete="one-time-code"
        placeholder={useRecovery ? "xxxx-xxxx" : "000000"}
        maxLength={useRecovery ? 9 : 6}
        value={code}
        onChange={(e) => setCode(useRecovery ? e.target.value : e.target.value.replace(/\D/g, ""))}
        autoFocus
      />
    </div>
  );

  let body: ReactNode;
  if (saved) {
    body = (
      <div className="space-y-5">
        <Heading title="Save these codes" text="Each one signs you in once if you lose your phone. They won't be shown again." />
        <RecoveryCodes codes={saved.recoveryCodes!} />
        <Button size="lg" className="w-full rounded-full" onClick={() => enter(saved)}>
          I've saved them
        </Button>
      </div>
    );
  } else if (challenge?.step === "setup") {
    body = (
      <form onSubmit={submitCode} className="space-y-5">
        <Heading title={<>Set up 2-step <span className="whitespace-nowrap">sign-in</span></>} onBack={back} />
        <ol className="space-y-1 text-sm text-muted-foreground">
          <li>1. Install Google Authenticator (or any authenticator app).</li>
          <li>2. Tap +, then scan this code.</li>
          <li>3. Enter the 6-digit code it shows.</li>
        </ol>
        <div className="flex items-center gap-4">
          <img src={challenge.qrCode} alt="QR code for your authenticator app" className="h-36 w-36 shrink-0 rounded-xl border bg-white p-1.5" />
          <div className="min-w-0 text-xs text-muted-foreground">
            <p>Can't scan? Enter this key:</p>
            <p className="mt-1 select-all break-words font-mono text-[13px] font-semibold text-foreground">{grouped(challenge.secret)}</p>
          </div>
        </div>
        {codeField}
        {errorBox}
        <Button type="submit" size="lg" className="w-full rounded-full" loading={loading} disabled={code.length !== 6}>
          <ShieldCheck className="h-4 w-4" /> Turn on and sign in
        </Button>
      </form>
    );
  } else if (challenge?.step === "code") {
    body = (
      <form onSubmit={submitCode} className="space-y-5">
        <Heading title="Enter code" text={useRecovery ? "One of the recovery codes you saved." : "From your authenticator app."} onBack={back} />
        {codeField}
        {errorBox}
        <Button type="submit" size="lg" className="w-full rounded-full" loading={loading} disabled={useRecovery ? code.replace(/[^a-z0-9]/gi, "").length !== 8 : code.length !== 6}>
          Sign in
        </Button>
        <button
          type="button"
          className="w-full text-center text-sm font-medium text-muted-foreground hover:text-foreground"
          onClick={() => {
            setUseRecovery((r) => !r);
            setCode("");
            setError(null);
          }}
        >
          {useRecovery ? "Use the app instead" : "Lost your phone? Use a recovery code"}
        </button>
      </form>
    );
  } else {
    body = (
      <form onSubmit={submitPassword} className="space-y-5">
        <Heading title="Sign in" text="Admin accounts only." />
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="email"
              className="h-12 pl-10"
              type="email"
              inputMode="email"
              autoComplete="username"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="password"
              className="h-12 pl-10"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
        {errorBox}
        <Button type="submit" size="lg" className="w-full rounded-full" loading={loading} disabled={!email.trim() || !password}>
          Continue
        </Button>
      </form>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col gap-6 p-4 sm:p-6 lg:h-[100dvh] lg:flex-row lg:gap-10 lg:p-8">
      {/* A plain purple panel with the name and what the panel is for */}
      <div className="relative flex shrink-0 items-center gap-3 overflow-hidden rounded-[28px] bg-sidebar px-6 py-6 text-white lg:w-[46%] lg:flex-col lg:items-start lg:justify-between lg:p-10">
        <div className="relative flex items-center gap-2.5">
          <BrandMark className="h-10 w-10" />
          <BrandName />
        </div>
        <div className="relative hidden lg:block">
          <h1 className="font-display text-[44px] font-extrabold leading-[0.95] tracking-[-0.02em] text-white xl:text-[52px]">
            Manage events, ticketing and gate passage.
          </h1>
          <p className="mt-4 max-w-sm text-white/75">Create events, issue tickets and put ticket checkers on the gates.</p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6 lg:overflow-y-auto">
        <div className="w-full max-w-sm">{body}</div>
      </div>
    </div>
  );
}
