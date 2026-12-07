import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/Layout";
import { Badge, Button, Card, CardContent, Field, Input, Loading, Modal, PageError, Switch, useConfirm } from "@/components/ui";
import { formatNumber } from "@/lib/utils";
import { createCategory, deleteCategory, listCategories, reorderCategories, updateCategory, type Category } from "@/services/admin";

export const useCategories = () =>
  useQuery({ queryKey: ["categories"], queryFn: () => listCategories().then((r) => r.data ?? []) });

function RenameModal({ category, onClose }: { category: Category; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(category.name);
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!name.trim()) return toast.error("Name the category.");
    setSaving(true);
    try {
      await updateCategory(category.id, { name: name.trim() });
      toast.success("Category renamed.");
      qc.invalidateQueries({ queryKey: ["categories"] });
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
      title={`Rename ${category.name}`}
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
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus onKeyDown={(e) => e.key === "Enter" && submit()} />
      </Field>
    </Modal>
  );
}

/** The site's menu of kinds of event: add, rename, order, hide, delete (only when no event uses it). */
export default function Categories() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { data: categories = [], isLoading, isError } = useCategories();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<Category | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["categories"] });

  const add = async () => {
    const n = name.trim();
    if (!n) return;
    setAdding(true);
    try {
      await createCategory(n);
      toast.success(`${n} added.`);
      setName("");
      refresh();
    } catch {
      /* toast shown */
    } finally {
      setAdding(false);
    }
  };
  const move = async (index: number, by: -1 | 1) => {
    const next = [...categories];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item!);
    qc.setQueryData(["categories"], next);
    try {
      await reorderCategories(next.map((c) => c.id));
    } catch {
      /* toast shown */
    } finally {
      refresh();
    }
  };
  const toggle = async (c: Category) => {
    try {
      await updateCategory(c.id, { isActive: !c.isActive });
      toast.success(c.isActive ? `${c.name} hidden.` : `${c.name} shown.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };
  const remove = async (c: Category) => {
    if (!(await confirm({ title: `Delete ${c.name}?`, confirmLabel: "Delete", danger: true }))) return;
    try {
      await deleteCategory(c.id);
      toast.success(`${c.name} deleted.`);
      refresh();
    } catch {
      /* toast shown */
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Categories" description="The menu on the GatePass site, in this order. Hidden ones stay on their events." />

      <Card>
        <CardContent className="space-y-4 pt-5 sm:pt-6">
          <div className="flex gap-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New category, e.g. Kids" maxLength={40} />
            <Button className="h-11 shrink-0" onClick={add} disabled={!name.trim()} loading={adding}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
          {isLoading ? (
            <Loading />
          ) : isError ? (
            <PageError />
          ) : (
            <ul className="divide-y">
              {categories.map((c, i) => {
                const inUse = c.eventCount > 0;
                return (
                  <li key={c.id} className="flex items-center gap-2 py-2.5 sm:gap-3">
                    <div className="flex shrink-0 flex-col">
                      <button
                        type="button"
                        className="flex h-5 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
                        aria-label={`Move ${c.name} up`}
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="flex h-5 w-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
                        aria-label={`Move ${c.name} down`}
                        disabled={i === categories.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-foreground">{c.name}</span>
                        {!c.isActive && <Badge variant="muted">Hidden</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatNumber(c.eventCount)} {c.eventCount === 1 ? "event" : "events"}
                        {c.builtIn && " · Sports and seasons"}
                      </div>
                    </div>
                    <Switch checked={c.isActive} onChange={() => toggle(c)} label={`Show ${c.name}`} />
                    <Button variant="ghost" size="icon" title="Rename" aria-label={`Rename ${c.name}`} onClick={() => setRenaming(c)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={c.builtIn ? "Built in: hide it instead" : inUse ? "In use: hide it instead" : "Delete"}
                      aria-label={`Delete ${c.name}`}
                      className="text-destructive"
                      disabled={inUse || c.builtIn}
                      onClick={() => remove(c)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      {renaming && <RenameModal category={renaming} onClose={() => setRenaming(null)} />}
    </div>
  );
}
