import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Field, Input, Loading, Modal, ProgressBar, Select } from "@/components/ui";
import { formatMoney, formatNumber } from "@/lib/utils";
import { createSeason, getSeason, listSeasons, updateEvent, type EventStats, type EventSummary } from "@/services/admin";
import { SeasonStatus } from "@/pages/Seasons";
import { SeasonTicketsCard, TicketTypesCard } from "./TicketTypesCard";
import { refreshEvent } from "./refresh";

const NEW = "new";

/** Which season this event's season tickets belong to: one of the same sport and country, or a new one. */
function SeasonModal({ event, onClose, onDone }: { event: EventSummary; onClose: () => void; onDone: (created: boolean) => void }) {
  const qc = useQueryClient();
  const { data: seasons = [] } = useQuery({ queryKey: ["seasons"], queryFn: () => listSeasons().then((r) => r.data ?? []) });
  const choices = seasons.filter((s) => s.isActive && s.sportId === event.sportId && s.country === event.siteCountry);
  const [picked, setPicked] = useState<string | null>(null);
  const seasonId = picked ?? choices[0]?.id ?? NEW;
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!event.sportId) return toast.error("Pick the event's sport first: Edit, then Sport.");
    if (seasonId === NEW && !name.trim()) return toast.error("Name the season.");
    setSaving(true);
    try {
      const id =
        seasonId === NEW
          ? (await createSeason({ name: name.trim(), sportId: event.sportId, country: event.siteCountry, organizerName: event.organizerName })).data!.id
          : seasonId;
      await updateEvent(event.id, { seasonId: id });
      refreshEvent(qc, event.id);
      for (const key of [["seasons"], ["season", id], ["sports"]]) qc.invalidateQueries({ queryKey: key });
      onDone(seasonId === NEW);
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
      title="Add season ticket"
      description="A season ticket gets in to every event in its season, with one QR code."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Next
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {choices.length > 0 && (
          <Field label="Season">
            <Select value={seasonId} onChange={(e) => setPicked(e.target.value)}>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value={NEW}>New season</option>
            </Select>
          </Field>
        )}
        {seasonId === NEW && (
          <Field label="Season name" hint="Buyers see it on the season ticket. Other events join it from their Season field.">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Premier League 2027" maxLength={150} autoFocus />
          </Field>
        )}
      </div>
    </Modal>
  );
}

/** Sports: the season tickets that also get in to this event. They belong to its season, shared by every event in it. */
function EventSeasonTickets({ event }: { event: EventSummary }) {
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState(false);
  const { data: season, isLoading } = useQuery({
    queryKey: ["season", event.seasonId],
    queryFn: () => getSeason(event.seasonId!).then((r) => r.data!),
    enabled: !!event.seasonId,
  });

  if (event.seasonId) {
    if (isLoading || !season)
      return (
        <Card>
          <Loading />
        </Card>
      );
    const n = season.events.length;
    return (
      <SeasonTicketsCard
        key={season.id}
        season={season}
        openNew={created}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              <Link to={`/seasons/${season.id}`} className="font-semibold text-foreground underline underline-offset-2">
                {season.name}
              </Link>{" "}
              · {formatNumber(n)} {n === 1 ? "event" : "events"}. One QR code gets in to each.
            </span>
            <SeasonStatus season={season} />
          </span>
        }
      />
    );
  }

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <div className="min-w-0">
          <CardTitle>Season tickets</CardTitle>
          <CardDescription className="mt-1.5">One ticket for every event in a season.</CardDescription>
        </div>
        <Button onClick={() => setAdding(true)}>
          <Plus className="h-4 w-4" /> Add season ticket
        </Button>
      </CardHeader>
      <div className="pb-2" />
      {adding && <SeasonModal event={event} onClose={() => setAdding(false)} onDone={setCreated} />}
    </Card>
  );
}

/** Ticket types (add, edit, what's left) and check-in per type. Sports events also get their season tickets here. */
export default function TicketTypesTab({ event, stats, issued }: { event: EventSummary; stats?: EventStats; issued: number }) {
  const sports = event.category === "sports";
  return (
    <div className="grid gap-6">
      <TicketTypesCard event={event} issued={issued} title={sports ? "Single tickets" : "Ticket types"} />
      {sports && <EventSeasonTickets event={event} />}

      {stats && stats.tiers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Checked in</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
            {stats.tiers.map((t) => (
              <div key={t.tier} className="min-w-0">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-semibold text-foreground">{t.tier}</span>
                  <span className="whitespace-nowrap tabular-nums text-foreground">
                    {formatNumber(t.checkedIn)} <span className="text-muted-foreground">/ {formatNumber(t.sold)} in</span>
                  </span>
                </div>
                <ProgressBar value={t.checkedIn} max={t.sold} className="mt-2" />
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {[t.revenue > 0 ? formatMoney(t.revenue, stats.currency) : null, t.complimentary > 0 ? `${formatNumber(t.complimentary)} complimentary` : null]
                    .filter(Boolean)
                    .join(" · ") || " "}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
