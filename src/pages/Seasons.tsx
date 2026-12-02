import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Pencil, Plus, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/Layout";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Input,
  Loading,
  Modal,
  PageError,
  Select,
  Switch,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useConfirm,
} from "@/components/ui";
import { formatDate, formatMoney, formatNumber } from "@/lib/utils";
import { createSeason, createSport, deleteSport, listSeasons, listSports, updateSport, type Season, type Sport } from "@/services/admin";

export const COUNTRY_NAMES: Record<string, string> = { RW: "Rwanda", UG: "Uganda" };

/** "Golf · Rwanda" */
export const seasonWhere = (s: Pick<Season, "sport" | "country">) => [s.sport, s.country ? COUNTRY_NAMES[s.country] ?? s.country : null].filter(Boolean).join(" · ");

export const useSports = () =>
  useQuery({ queryKey: ["sports"], queryFn: () => listSports().then((r) => r.data ?? []) });

function NewSeasonModal({ sports, onClose }: { sports: Sport[]; onClose: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const choices = sports.filter((s) => s.isActive);
  const [name, setName] = useState("");
  const [sportId, setSportId] = useState(choices[0]?.id ?? "");
  const [country, setCountry] = useState("RW");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) return toast.error("Name the season.");
    if (!sportId) return toast.error("Pick the sport.");
    setSaving(true);
    try {
      const res = await createSeason({ name: name.trim(), sportId, country });
      qc.invalidateQueries({ queryKey: ["seasons"] });
      qc.invalidateQueries({ queryKey: ["sports"] });
      toast.success("Season created. Add its events and season tickets next.");
      navigate(`/seasons/${res.data!.id}`);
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
      title="New season"
      description="Events sold together. One season ticket gets in to each of them."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Create
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Name">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Kigali Golf Open 2027" maxLength={150} autoFocus />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sport">
            <Select value={sportId} onChange={(e) => setSportId(e.target.value)}>
              {choices.length === 0 && <option value="">Add a sport first</option>}
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Country">
            <Select value={country} onChange={(e) => setCountry(e.target.value)}>
              <option value="RW">Rwanda</option>
              <option value="UG">Uganda</option>
            </Select>
          </Field>
        </div>
      </div>
    </Modal>
  );
}

function RenameSportModal({ sport, onClose }: { sport: Sport; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(sport.name);
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!name.trim()) return toast.error("Name the sport.");
    setSaving(true);
    try {
      await updateSport(sport.id, { name: name.trim() });
      toast.success("Sport renamed.");
      for (const key of [["sports"], ["seasons"], ["events"]]) qc.invalidateQueries({ queryKey: key });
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
      title={`Rename ${sport.name}`}
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} loading={saving}>
            Save
          </Button>
        </>
      }
    >
      <Field label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
      </Field>
    </Modal>
  );
}

/** The site's Sports filters: add, rename, hide, delete (only when nothing uses it). */
function SportsCard() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { data: sports = [], isLoading } = useSports();
  const [name, setName] = useState("");
  const [renaming, setRenaming] = useState<Sport | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["sports"] });

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    try {
      await createSport(n);
      toast.success(`${n} added.`);
      setName("");
      refresh();
    } catch {
      /* toast shown */
    }
  };
  const toggle = async (s: Sport) => {
    try {
      await updateSport(s.id, { isActive: !s.isActive });
      toast.success(s.isActive ? `${s.name} hidden.` : `${s.name} shown.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };
  const remove = async (s: Sport) => {
    if (!(await confirm({ title: `Delete ${s.name}?`, confirmLabel: "Delete", danger: true }))) return;
    try {
      await deleteSport(s.id);
      toast.success(`${s.name} deleted.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sports</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">The filters on the site's Sports page. Hidden ones stay on their events.</p>
        {isLoading ? (
          <Loading />
        ) : (
          <ul className="divide-y">
            {sports.map((s) => {
              const used = s.eventCount + s.seasonCount;
              return (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-foreground">{s.name}</span>
                      {!s.isActive && <Badge variant="muted">Hidden</Badge>}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {formatNumber(s.eventCount)} {s.eventCount === 1 ? "event" : "events"} · {formatNumber(s.seasonCount)}{" "}
                      {s.seasonCount === 1 ? "season" : "seasons"}
                    </div>
                  </div>
                  <Switch checked={s.isActive} onChange={() => toggle(s)} label={`Show ${s.name}`} />
                  <Button variant="ghost" size="icon" title="Rename" aria-label={`Rename ${s.name}`} onClick={() => setRenaming(s)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title={used ? "In use: hide it instead" : "Delete"}
                    aria-label={`Delete ${s.name}`}
                    className="text-destructive"
                    disabled={used > 0}
                    onClick={() => remove(s)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add a sport, e.g. Basketball" maxLength={60} />
          <Button variant="outline" className="h-11" onClick={add} disabled={!name.trim()}>
            <Plus className="h-4 w-4" /> Add
          </Button>
        </div>
      </CardContent>
      {renaming && <RenameSportModal sport={renaming} onClose={() => setRenaming(null)} />}
    </Card>
  );
}

/** Only what needs attention, like the Events list. */
export function SeasonStatus({ season }: { season: Season }) {
  if (!season.isActive) return <Badge variant="muted">Off</Badge>;
  if (season.events.length === 0) return <Badge variant="warning">No events</Badge>;
  if (season.events.every((e) => e.ended)) return <Badge variant="muted">Ended</Badge>;
  if (!season.isListed) return <Badge variant="warning">Not on site</Badge>;
  return null;
}

export default function Seasons() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const { data: sports = [] } = useSports();
  const { data: seasons = [], isLoading, isError } = useQuery({ queryKey: ["seasons"], queryFn: () => listSeasons().then((r) => r.data ?? []) });

  return (
    <div>
      <PageHeader
        kicker="Sports"
        title="Seasons"
        description="Events sold together, with season tickets. Single tickets stay on each event."
        action={
          <Button className="rounded-full px-5" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> New season
          </Button>
        }
      />

      <div className="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          {isLoading ? (
            <Loading />
          ) : isError ? (
            <div className="p-4">
              <PageError />
            </div>
          ) : seasons.length === 0 ? (
            <EmptyState
              icon={Trophy}
              title="No seasons yet."
              action={
                <Button size="sm" onClick={() => setCreating(true)}>
                  Create a season
                </Button>
              }
            />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>Season</TH>
                  <TH>Events</TH>
                  <TH className="text-right">Sold</TH>
                  <TH className="text-right">Value</TH>
                </TR>
              </THead>
              <TBody>
                {seasons.map((s) => {
                  const next = s.events.find((e) => !e.ended);
                  return (
                    <TR key={s.id} className="cursor-pointer" onClick={() => navigate(`/seasons/${s.id}`)}>
                      <TD>
                        <div className="flex items-center gap-2">
                          <span className="max-w-[280px] truncate font-semibold text-foreground">{s.name}</span>
                          <SeasonStatus season={s} />
                        </div>
                        <div className="text-xs text-muted-foreground">{seasonWhere(s)}</div>
                      </TD>
                      <TD className="whitespace-nowrap">
                        <div className="text-foreground">{formatNumber(s.events.length)}</div>
                        {next && <div className="text-xs text-muted-foreground">Next {formatDate(next.startsAt)}</div>}
                      </TD>
                      <TD className="text-right font-semibold tabular-nums text-foreground">{formatNumber(s.sold)}</TD>
                      <TD className="whitespace-nowrap text-right font-semibold tabular-nums text-foreground">
                        {s.revenue > 0 ? formatMoney(s.revenue, s.currency) : <span className="font-normal text-muted-foreground">—</span>}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
        </Card>
        <SportsCard />
      </div>

      {creating && <NewSeasonModal sports={sports} onClose={() => setCreating(false)} />}
    </div>
  );
}
