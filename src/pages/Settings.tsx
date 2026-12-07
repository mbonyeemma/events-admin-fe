import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/Layout";
import { Avatar, Badge, Button, Card, CardContent, CardHeader, CardTitle, Field, Input, Modal, useConfirm } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { RecoveryCodes } from "@/pages/Login";
import { ApiError } from "@/lib/api";
import { changeOwnPassword, renewRecoveryCodes, resetTwoFactor, twoFactorStatus } from "@/services/admin";
import { formatDate, formatPhone } from "@/lib/utils";

/** New recovery codes: confirm with a code from the app, then show them once. */
function NewCodesModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const res = await renewRecoveryCodes(code);
      setCodes(res.data!.recoveryCodes);
      qc.invalidateQueries({ queryKey: ["two-factor"] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't make new codes.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={codes ? "Save these codes" : "New recovery codes"}
      description={codes ? "The old ones no longer work. These won't be shown again." : "The old ones stop working."}
      size="sm"
      footer={
        codes ? (
          <Button onClick={onClose}>I've saved them</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving} disabled={code.length !== 6}>
              Make new codes
            </Button>
          </>
        )
      }
    >
      {codes ? (
        <RecoveryCodes codes={codes} />
      ) : (
        <Field label="Code from your authenticator app" error={error ?? undefined}>
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            className="text-center font-mono text-lg tracking-[0.3em]"
            placeholder="000000"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && code.length === 6 && submit()}
            autoFocus
          />
        </Field>
      )}
    </Modal>
  );
}

/** The signed-in admin's 2-step sign-in: since when, recovery codes, moving to a new phone. */
function TwoFactorCard() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [renewing, setRenewing] = useState(false);
  const { data } = useQuery({ queryKey: ["two-factor"], queryFn: () => twoFactorStatus().then((r) => r.data!) });

  const moveToNewPhone = async () => {
    const ok = await confirm({
      title: "Move to a new phone?",
      message: "You're signed out, then you scan a new QR code with the new phone. The old phone's codes and your recovery codes stop working.",
      confirmLabel: "Sign out and set up",
    });
    if (!ok || !admin) return;
    try {
      await resetTwoFactor(admin.staffId);
      logout();
      navigate("/login");
    } catch {
      /* toast shown */
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-faint" /> 2-step sign-in
        </CardTitle>
        <Badge variant="success">On</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="divide-y text-sm">
          <div className="flex justify-between py-2.5">
            <span className="text-muted-foreground">Authenticator app</span>
            <span className="font-medium text-foreground">{data?.since ? `Since ${formatDate(data.since)}` : "—"}</span>
          </div>
          <div className="flex justify-between py-2.5">
            <span className="text-muted-foreground">Recovery codes</span>
            <span className={data && data.recoveryCodesLeft <= 2 ? "font-semibold text-destructive" : "font-medium text-foreground"}>
              {data ? `${data.recoveryCodesLeft} left` : "—"}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setRenewing(true)}>
            New recovery codes
          </Button>
          <Button variant="outline" onClick={moveToNewPhone}>
            Move to a new phone
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Lost your phone and your codes? Another admin can reset it under Team.</p>
      </CardContent>
      {renewing && <NewCodesModal onClose={() => setRenewing(false)} />}
    </Card>
  );
}

/** The signed-in admin's account: details, password and signing out. */
export default function Settings() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [repeat, setRepeat] = useState("");
  const [saving, setSaving] = useState(false);
  const mismatch = repeat.length > 0 && repeat !== next;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return toast.error("New password must be at least 8 characters.");
    if (next !== repeat) return toast.error("The new passwords don't match.");
    setSaving(true);
    try {
      await changeOwnPassword(current, next);
      toast.success("Password changed.");
      setCurrent("");
      setNext("");
      setRepeat("");
    } catch {
      /* toast shown */
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader kicker="Your account" title="Settings" />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
        <div className="space-y-4 lg:space-y-6">
        <TwoFactorCard />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-faint" /> Change password
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} className="max-w-md space-y-4">
              <Field label="Current password">
                <Input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
              </Field>
              <Field label="New password" hint="At least 8 characters.">
                <Input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
              </Field>
              <Field label="New password again" hint={mismatch ? <span className="text-destructive">Doesn't match the new password.</span> : undefined}>
                <Input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
              </Field>
              <Button type="submit" className="rounded-full px-6" loading={saving} disabled={!current || !next || !repeat || mismatch}>
                Change password
              </Button>
            </form>
          </CardContent>
        </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardContent className="pt-5 sm:pt-6">
              <div className="flex items-center gap-4">
                <Avatar name={admin?.name ?? ""} className="h-14 w-14 text-base" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold text-foreground">{admin?.name}</p>
                  <p className="text-sm text-muted-foreground">{formatPhone(admin?.phone)}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t pt-4 text-sm">
                <span className="text-muted-foreground">Role</span>
                <Badge variant="solid">Admin</Badge>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">To change your name or phone number, ask another admin to edit you under Team.</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex items-center justify-between gap-3 pt-5 sm:pt-6">
              <div>
                <p className="font-semibold text-foreground">Sign out</p>
                <p className="text-sm text-muted-foreground">On this device.</p>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
              >
                <LogOut className="h-4 w-4" /> Sign out
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
