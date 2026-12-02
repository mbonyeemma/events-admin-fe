import { useEffect, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarDays, Plus, Power, Ticket, Trash2, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/Layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Loading,
  PageError,
  Select,
  StatCard,
  Switch,
  Textarea,
  useConfirm,
} from "@/components/ui";
import { ImagePicker } from "@/components/ImagePicker";
import { eventPhase, formatDate, formatMoney, formatNumber, formatTime } from "@/lib/utils";
import { deleteSeason, getSeason, listEvents, updateEvent, updateSeason, type Season, type SeasonInput } from "@/services/admin";
import { SeasonTicketsCard } from "@/pages/event/TicketTypesCard";
import { refreshEvent } from "@/pages/event/refresh";
import { COUNTRY_NAMES, SeasonStatus, seasonWhere, useSports } from "@/pages/Seasons";

const refreshSeason = (qc: QueryClient, seasonId: string) => {
  for (const key of [["season", seasonId], ["seasons"], ["sports"], ["ticket-types", seasonId]]) qc.invalidateQueries({ queryKey: key });
};

/** The season's events: open one, take one out, add one of the same sport and country. */
function EventsCard({ season }: { season: Season }) {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [adding, setAdding] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { data: events = [] } = useQuery({ queryKey: ["events"], queryFn: () => listEvents().then((r) => r.data ?? []) });
  const choices = events.filter(
    (e) => !e.seasonId && e.isActive && e.sportId === season.sportId && e.siteCountry === season.country && eventPhase(e.startsAt) !== "past",
  );

  const move = async (eventId: string, seasonId: string | null) => {
    setBusy(eventId);
    try {
      await updateEvent(eventId, { seasonId });
      refreshSeason(qc, season.id);
      refreshEvent(qc, eventId);
      return true;
    } catch {
      return false; // toast shown
    } finally {
      setBusy(null);
    }
  };

  const add = async () => {
    const event = choices.find((e) => e.id === adding);
    if (!event) return;
    if (await move(event.id, season.id)) {
      toast.success(season.sold > 0 ? `${event.name} added. Season tickets already sold get in to it too.` : `${event.name} added.`);
      setAdding("");
    }
  };

  const remove = async (eventId: string, name: string) => {
    const ok = await confirm({
      title: `Take ${name} out of the season?`,
      message: "Its single tickets stay on sale. Not possible once season tickets include it.",
      confirmLabel: "Take out",
      danger: true,
    });
    if (ok && (await move(eventId, null))) toast.success(`${name} taken out.`);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Events</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {season.events.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events yet. Season tickets go on sale once it has one to come.</p>
        ) : (
          <ul className="divide-y">
            {season.events.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link to={`/events/${e.id}`} className="truncate font-semibold text-foreground hover:underline">
                      {e.name}
                    </Link>
                    {e.ended && <Badge variant="muted">Ended</Badge>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">
                    {formatDate(e.startsAt)} · {formatTime(e.startsAt)} · {e.venue}
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  title="Take out"
                  aria-label={`Take ${e.name} out of the season`}
                  className="text-muted-foreground"
                  loading={busy === e.id}
                  onClick={() => remove(e.id, e.name)}
                >
                  {busy !== e.id && <X className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2">
          <Select value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Event to add">
            <option value="">
              {choices.length ? "Add an event…" : `No ${season.sport ?? ""} events to come in ${COUNTRY_NAMES[season.country ?? ""] ?? "this country"}`}
            </option>
            {choices.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} · {formatDate(e.startsAt)}
              </option>
            ))}
          </Select>
          <Button variant="outline" className="h-11" onClick={add} disabled={!adding || !!busy}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Events show here once their kind is Sports and their sport is {season.sport ?? "this season's"}.
        </p>
      </CardContent>
    </Card>
  );
}

type DetailsValues = Pick<SeasonInput, "name" | "sportId" | "country" | "organizerName" | "description" | "bannerId" | "isListed" | "isFeatured">;

const toValues = (s: Season): DetailsValues => ({
  name: s.name,
  sportId: s.sportId ?? "",
  country: s.country ?? "RW",
  organizerName: s.organizerName ?? "",
  description: s.description ?? "",
  bannerId: s.bannerId,
  isListed: s.isListed,
  isFeatured: s.isFeatured,
});

function DetailsCard({ season }: { season: Season }) {
  const qc = useQueryClient();
  const { data: sports = [] } = useSports();
  const [values, setValues] = useState<DetailsValues>(() => toValues(season));
  const [saving, setSaving] = useState(false);
  useEffect(() => setValues(toValues(season)), [JSON.stringify(toValues(season))]);
  const set = (patch: Partial<DetailsValues>) => setValues((v) => ({ ...v, ...patch }));
  const dirty = JSON.stringify(values) !== JSON.stringify(toValues(season));
  const sportChoices = sports.filter((s) => s.isActive || s.id === season.sportId);

  const save = async () => {
    if (!values.name.trim()) return toast.error("Name the season.");
    setSaving(true);
    try {
      await updateSeason(season.id, {
        ...values,
        name: values.name.trim(),
        organizerName: values.organizerName?.trim() || null,
        description: values.description?.trim() || null,
      });
      toast.success("Season saved.");
      refreshSeason(qc, season.id);
    } catch {
      /* toast shown */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Details</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Field label="Banner" hint="Shown on the site.">
          <ImagePicker imageId={values.bannerId} onChange={(bannerId) => set({ bannerId })} emptyLabel="Add a banner" aspect="banner" />
        </Field>
        <Field label="Name">
          <Input value={values.name} onChange={(e) => set({ name: e.target.value })} maxLength={150} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sport">
            <Select value={values.sportId} onChange={(e) => set({ sportId: e.target.value })}>
              {sportChoices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Country" hint={season.sold > 0 ? "Fixed: season tickets were sold." : undefined}>
            <Select value={values.country} onChange={(e) => set({ country: e.target.value })} disabled={season.sold > 0}>
              <option value="RW">Rwanda</option>
              <option value="UG">Uganda</option>
            </Select>
          </Field>
        </div>
        <Field label="Organiser name" hint="Shown to buyers.">
          <Input value={values.organizerName ?? ""} onChange={(e) => set({ organizerName: e.target.value })} placeholder="GatePass" maxLength={150} />
        </Field>
        <Field label="Description">
          <Textarea value={values.description ?? ""} onChange={(e) => set({ description: e.target.value })} maxLength={4000} placeholder="What the season ticket covers…" />
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-xl bg-muted px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Show on the GatePass site</p>
            <p className="text-xs text-muted-foreground">Once it has season tickets and events to come.</p>
          </div>
          <Switch checked={values.isListed} onChange={(isListed) => set({ isListed })} label="Show on the GatePass site" />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-body">
          <input type="checkbox" className="h-4 w-4 accent-[#1E0A3C]" checked={values.isFeatured} onChange={(e) => set({ isFeatured: e.target.checked })} />
          Feature it on the Sports page
        </label>
        {dirty && (
          <div className="flex justify-end gap-2 border-t pt-4">
            <Button variant="outline" onClick={() => setValues(toValues(season))}>
              Cancel
            </Button>
            <Button onClick={save} loading={saving}>
              Save
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function SeasonDetail() {
  const { seasonId = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<"active" | "delete" | null>(null);
  const { data: season, isLoading, isError } = useQuery({ queryKey: ["season", seasonId], queryFn: () => getSeason(seasonId).then((r) => r.data!) });

  if (isLoading) return <Loading />;
  if (isError || !season) return <PageError message="Season not found." />;

  const toCome = season.events.filter((e) => !e.ended).length;

  const setActive = async (isActive: boolean) => {
    setBusy("active");
    try {
      await updateSeason(season.id, { isActive });
      toast.success(isActive ? "Season turned on." : "Season turned off. Season tickets sold still get in.");
      refreshSeason(qc, season.id);
    } catch {
      /* toast shown */
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete ${season.name}?`,
      message: "Its events stay, with their single tickets. Not possible once season tickets are sold: turn it off instead.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    setBusy("delete");
    try {
      await deleteSeason(season.id);
      toast.success("Season deleted.");
      for (const e of season.events) refreshEvent(qc, e.id);
      refreshSeason(qc, season.id);
      navigate("/seasons", { replace: true });
    } catch {
      setBusy(null); // toast shown
    }
  };

  return (
    <div>
      <Link to="/seasons" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Seasons
      </Link>
      <PageHeader
        kicker={seasonWhere(season)}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {season.name} <SeasonStatus season={season} />
          </span>
        }
        action={
          <>
            <Button variant="outline" size="sm" onClick={() => setActive(!season.isActive)} loading={busy === "active"}>
              <Power className="h-4 w-4" /> {season.isActive ? "Turn off" : "Turn on"}
            </Button>
            <Button variant="dangerOutline" size="sm" onClick={remove} loading={busy === "delete"} disabled={season.sold > 0}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Season tickets sold" value={formatNumber(season.sold)} icon={Ticket} tone="brand" />
        <StatCard label="Value" value={season.revenue > 0 ? formatMoney(season.revenue, season.currency) : "—"} icon={Wallet} />
        <StatCard label="Events" value={formatNumber(season.events.length)} hint={`${formatNumber(toCome)} to come`} icon={CalendarDays} />
      </div>

      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-4 lg:space-y-6">
          <EventsCard season={season} />
          <SeasonTicketsCard season={season} />
        </div>
        <DetailsCard season={season} />
      </div>
    </div>
  );
}
