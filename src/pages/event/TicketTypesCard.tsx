import { useState, type ReactNode } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Power, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { cn, formatMoney, formatNumber, parseAmount, TICKET_COLORS } from "@/lib/utils";
import {
  createType,
  deleteType,
  listTypes,
  updateType,
  type EventSummary,
  type Season,
  type TicketType,
  type TypesOwner,
} from "@/services/admin";
import { refreshEvent } from "./refresh";

const PRESETS = ["Ordinary", "VIP 1", "VIP 2", "VVIP", "Table", "Early bird"];
const SEASON_PRESETS = ["Season ticket", "VIP", "Junior"];

export function ColorChoice({
  value,
  onChange,
  fallback,
  fallbackLabel = "Event colour",
}: {
  value: string | null;
  onChange: (c: string | null) => void;
  fallback?: string;
  fallbackLabel?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {fallback && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className={cn(
            "flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold",
            value === null ? "border-primary bg-accent text-foreground" : "border-input text-muted-foreground hover:bg-accent"
          )}
        >
          <span className="h-4 w-4 rounded-full" style={{ background: fallback }} /> {fallbackLabel}
        </button>
      )}
      {TICKET_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`Colour ${c}`}
          onClick={() => onChange(c)}
          className={cn("h-9 w-9 rounded-full border-2 transition-transform hover:scale-105", value?.toUpperCase() === c ? "border-primary ring-2 ring-primary/30" : "border-white shadow")}
          style={{ background: c }}
        />
      ))}
      <label className="relative flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-input px-3 text-xs font-semibold text-muted-foreground hover:bg-accent">
        <span className="h-4 w-4 rounded-full border" style={{ background: value ?? fallback ?? "#1E0A3C" }} />
        Custom
        <input
          type="color"
          className="absolute inset-0 cursor-pointer opacity-0"
          value={value ?? fallback ?? "#1E0A3C"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
        />
      </label>
    </div>
  );
}

/** Where a card's ticket types belong, and what to refresh after a change. */
type CardOwner = {
  owner: TypesOwner;
  /** Colour a type without its own uses (the event's ticket colour). */
  ticketColor: string;
  colorLabel: string;
  presets: string[];
  refresh: (qc: QueryClient) => void;
};

function TicketTypeModal({ card, type, onClose }: { card: CardOwner; type: TicketType | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(type?.name ?? "");
  const [price, setPrice] = useState(type ? String(type.price) : "");
  const [capacity, setCapacity] = useState(type?.capacity ? String(type.capacity) : "");
  const [notes, setNotes] = useState(type?.notes ?? "");
  const [color, setColor] = useState<string | null>(type?.color ?? null);
  const [saving, setSaving] = useState(false);
  const amount = parseAmount(price);

  const submit = async () => {
    if (!name.trim()) return toast.error("Name the ticket type, e.g. VIP 1.");
    if (amount === null) return toast.error("Enter the price, e.g. 200000 or 200k (0 for free).");
    if (capacity && !(Number.isInteger(Number(capacity)) && Number(capacity) >= 1)) return toast.error("Quantity must be a whole number.");
    const body = { name: name.trim(), price: amount, capacity: capacity ? Number(capacity) : null, notes: notes.trim() || null, color };
    setSaving(true);
    try {
      if (type) await updateType(card.owner, type.id, body);
      else await createType(card.owner, body);
      toast.success(type ? "Ticket type saved." : `${body.name} added.`);
      card.refresh(qc);
      onClose();
    } catch {
      /* toast shown */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={type ? `Edit ${type.name}` : "Add ticket type"}
      description={type && type.issued > 0 ? "Changing the price only affects tickets issued from now on." : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            {type ? "Save" : "Add ticket type"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. VIP 1" maxLength={60} autoFocus />
          {!type && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {card.presets.map((p) => (
                <button key={p} type="button" onClick={() => setName(p)} className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-secondary">
                  {p}
                </button>
              ))}
            </div>
          )}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Price (${type?.currency ?? "RWF"})`} hint={amount !== null && price ? formatMoney(amount, type?.currency) : "e.g. 200000, 200k or 1.5m; 0 = free"}>
            <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="200k" inputMode="decimal" />
          </Field>
          <Field label="Quantity (optional)" hint={type && type.issued > 0 ? `${type.issued} already issued` : "Leave empty for no limit"}>
            <Input type="number" min={type?.issued || 1} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="No limit" />
          </Field>
        </div>
        <Field label="Notes (optional)" hint="What it includes. Shown to you and your team, e.g. “Table for 8, 2 bottles”.">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} className="min-h-[80px]" placeholder="Front rows, free welcome drink" />
        </Field>
        <Field label="Ticket colour">
          <ColorChoice value={color} onChange={setColor} fallback={card.ticketColor} fallbackLabel={card.colorLabel} />
        </Field>
      </div>
    </Modal>
  );
}

/** The smaller of two limits; null = no limit. */
const minLeft = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.min(a, b));

/**
 * Tickets the event can still issue (null = no limit): what's left of its total, and of the ticket
 * types on sale, whichever runs out first. `issued`: its tickets issued, not void.
 */
export function ticketsLeft(types: TicketType[], ticketLimit: number | null, issued: number): number | null {
  const eventLeft = ticketLimit !== null ? Math.max(ticketLimit - issued, 0) : null;
  const active = types.filter((t) => t.isActive);
  const typesLeft = active.length === 0 || active.some((t) => t.remaining === null) ? null : active.reduce((n, t) => n + (t.remaining ?? 0), 0);
  return minLeft(typesLeft, eventLeft);
}

/** "12 left", "Sold out" or "No limit". */
function Left({ n }: { n: number | null }) {
  if (n === null) return <div className="font-bold text-muted-foreground">No limit</div>;
  if (n === 0) return <div className="font-bold text-destructive">Sold out</div>;
  return <div className="font-bold tabular-nums text-foreground">{formatNumber(n)} left</div>;
}

/** Ticket types with what's left of each. `issued`: the event's tickets issued (not void), for its total. */
export function TicketTypesCard({ event, issued = event.ticketCount, title = "Ticket types" }: { event: EventSummary; issued?: number; title?: string }) {
  const card: CardOwner = {
    owner: { kind: "event", id: event.id },
    ticketColor: event.ticketColor,
    colorLabel: "Event colour",
    presets: PRESETS,
    refresh: (qc) => refreshEvent(qc, event.id),
  };
  return <TypesCard card={card} title={title} ticketLimit={event.ticketLimit} issued={issued} />;
}

/**
 * A season's season tickets: one QR code each, in once at each of its events. `openNew` opens
 * "Add ticket type" straight away (a season just made for one).
 */
export function SeasonTicketsCard({ season, description, openNew }: { season: Season; description?: ReactNode; openNew?: boolean }) {
  const card: CardOwner = {
    owner: { kind: "season", id: season.id },
    ticketColor: "#1E0A3C",
    colorLabel: "GatePass purple",
    presets: SEASON_PRESETS,
    refresh: (qc) => {
      for (const key of [["ticket-types", season.id], ["season", season.id], ["seasons"]]) qc.invalidateQueries({ queryKey: key });
    },
  };
  return <TypesCard card={card} title="Season tickets" addLabel="Add season ticket" description={description} openNew={openNew} ticketLimit={null} issued={season.sold} />;
}

function TypesCard({
  card,
  title,
  addLabel = "Add ticket type",
  description,
  openNew,
  ticketLimit,
  issued,
}: {
  card: CardOwner;
  title: string;
  addLabel?: string;
  description?: ReactNode;
  openNew?: boolean;
  ticketLimit: number | null;
  issued: number;
}) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<TicketType | "new" | null>(openNew ? "new" : null);
  const { data: types = [], isLoading } = useQuery({
    queryKey: ["ticket-types", card.owner.id],
    queryFn: () => listTypes(card.owner).then((r) => r.data ?? []),
  });

  const refresh = () => card.refresh(qc);

  const toggle = async (t: TicketType) => {
    try {
      await updateType(card.owner, t.id, { isActive: !t.isActive });
      toast.success(t.isActive ? `${t.name} turned off.` : `${t.name} is on sale again.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };

  const remove = async (t: TicketType) => {
    if (!(await confirm({ title: `Delete ${t.name}?`, confirmLabel: "Delete", danger: true }))) return;
    try {
      await deleteType(card.owner, t.id);
      toast.success(`${t.name} deleted.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };

  const typeTotal = types.every((t) => t.capacity !== null) ? types.reduce((s, t) => s + (t.capacity ?? 0), 0) : null;

  // What can still be issued: each type's own quantity, and the event's total, whichever runs out first.
  const eventLeft = ticketLimit !== null ? Math.max(ticketLimit - issued, 0) : null;
  const leftOf = (t: TicketType) => minLeft(t.remaining, eventLeft);
  const totalLeft = ticketsLeft(types, ticketLimit, issued);
  const revenue = types.reduce((n, t) => n + t.revenue, 0);

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="min-w-0">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription className="mt-1.5">{description}</CardDescription>}
        </div>
        <Button onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" /> {addLabel}
        </Button>
      </CardHeader>
      {isLoading ? (
        <Loading />
      ) : types.length === 0 ? (
        <EmptyState icon={Tags} title="No ticket types yet." />
      ) : (
        <div className="divide-y border-t">
          {types.map((t) => (
            <div key={t.id} className={cn("flex flex-wrap items-start gap-4 px-5 py-4 sm:px-6", !t.isActive && "opacity-60")}>
              <span className="mt-1 h-5 w-5 shrink-0 rounded-full" style={{ background: t.color ?? card.ticketColor }} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-foreground">{t.name}</span>
                  {!t.isActive && <Badge variant="muted">Off</Badge>}
                </div>
                {t.notes && <p className="mt-0.5 text-sm text-muted-foreground">{t.notes}</p>}
              </div>
              <div className="w-36 text-right">
                <div className="font-bold tabular-nums text-foreground">{t.price === 0 ? "Free" : formatMoney(t.price, t.currency)}</div>
                <div className="text-xs tabular-nums text-muted-foreground">
                  {t.revenue > 0 ? formatMoney(t.revenue, t.currency) : "\u00a0"}
                </div>
              </div>
              <div className="w-32 text-right">
                <Left n={leftOf(t)} />
                <div className="text-xs tabular-nums text-muted-foreground">
                  {t.capacity !== null ? `${formatNumber(t.issued)} / ${formatNumber(t.capacity)}` : formatNumber(t.issued)} issued
                  {t.complimentary > 0 && ` · ${formatNumber(t.complimentary)} comp`}
                </div>
              </div>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label={`Edit ${t.name}`} title="Edit" onClick={() => setEditing(t)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label={t.isActive ? `Turn off ${t.name}` : `Turn on ${t.name}`} title={t.isActive ? "Stop issuing" : "Issue again"} onClick={() => toggle(t)}>
                  <Power className={cn("h-4 w-4", t.isActive ? "text-muted-foreground" : "text-success")} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  aria-label={`Delete ${t.name}`}
                  title={t.issued > 0 ? "Tickets were issued; turn it off instead" : "Delete"}
                  disabled={t.issued > 0}
                  onClick={() => remove(t)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
          {/* Event total */}
          <div className="flex flex-wrap items-start gap-4 bg-muted/60 px-5 py-4 sm:px-6">
            <span className="h-5 w-5 shrink-0" />
            <div className="min-w-0 flex-1 font-bold text-foreground">Total</div>
            <div className="w-36 text-right font-bold tabular-nums text-foreground">{revenue > 0 ? formatMoney(revenue, types[0].currency) : "\u00a0"}</div>
            <div className="w-32 text-right">
              <Left n={totalLeft} />
              <div className="text-xs tabular-nums text-muted-foreground">
                {totalLeft !== null ? `${formatNumber(issued)} / ${formatNumber(issued + totalLeft)}` : formatNumber(issued)} issued
              </div>
            </div>
            {/* Lines up with the row actions */}
            <span className="hidden w-[116px] sm:block" />
          </div>
        </div>
      )}
      {ticketLimit !== null && typeTotal !== null && typeTotal > ticketLimit && (
        <p className="border-t px-5 py-3 text-xs text-warning">
          Ticket types add up to {typeTotal.toLocaleString()}, more than the event's total of {ticketLimit.toLocaleString()}. Issuing stops at {ticketLimit.toLocaleString()}.
        </p>
      )}
      {editing && <TicketTypeModal card={card} type={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}
