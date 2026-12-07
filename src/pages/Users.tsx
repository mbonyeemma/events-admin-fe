import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Store } from "lucide-react";
import { PageHeader } from "@/components/Layout";
import { Card, EmptyState, Input, Loading, PageError, Segmented } from "@/components/ui";
import { AccountsTable, matchAccount, useBuyers, useOrganisers } from "@/components/Organisers";
import { counted } from "@/lib/utils";

type Kind = "organizer" | "attendee";

/** Users: accounts on the GatePass site. Organisers post events, buyers buy tickets. */
export default function Users() {
  const [params, setParams] = useSearchParams();
  // ?role=organiser | buyer
  const kind: Kind = params.get("role") === "buyer" || params.get("role") === "attendee" ? "attendee" : "organizer";
  const [search, setSearch] = useState("");

  const organisers = useOrganisers();
  const buyers = useBuyers();
  const accounts = kind === "attendee" ? buyers : organisers;
  const rows = useMemo(() => (accounts.data ?? []).filter((a) => matchAccount(a, search)), [accounts.data, search]);

  return (
    <div>
      <PageHeader title="Users" description="People with an account on the GatePass site." />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Segmented<Kind>
          value={kind}
          onChange={(k) => setParams(k === "attendee" ? { role: "buyer" } : {}, { replace: true })}
          options={[
            { value: "organizer", label: counted("Organisers", organisers.data?.length) },
            { value: "attendee", label: counted("Buyers", buyers.data?.length) },
          ]}
        />
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      <Card>
        {accounts.isLoading ? (
          <Loading />
        ) : accounts.isError ? (
          <div className="p-4">
            <PageError />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Store} title={search ? "No one matches." : kind === "organizer" ? "No organisers yet." : "No buyers yet."} />
        ) : (
          <AccountsTable accounts={rows} kind={kind} manage />
        )}
      </Card>
    </div>
  );
}
