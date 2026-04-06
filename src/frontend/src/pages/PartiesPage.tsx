import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Principal } from "@icp-sdk/core/principal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { Party } from "../backend.d";
import { useActor } from "../hooks/useActor";

const EMPTY_PARTY: Omit<Party, "id" | "principal"> & { principal: string } = {
  name: "",
  contact: "",
  address: "",
  gstNumber: "",
  principal: "",
};

export function PartiesPage() {
  const { actor } = useActor();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editParty, setEditParty] = useState<Party | null>(null);
  const [form, setForm] = useState(EMPTY_PARTY);

  const { data: parties = [], isLoading } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const openAdd = () => {
    setEditParty(null);
    setForm(EMPTY_PARTY);
    setOpen(true);
  };
  const openEdit = (p: Party) => {
    setEditParty(p);
    setForm({
      name: p.name,
      contact: p.contact,
      address: p.address,
      gstNumber: p.gstNumber,
      principal: p.principal.toString(),
    });
    setOpen(true);
  };

  const { mutate: save, isPending } = useMutation({
    mutationFn: async () => {
      let principal: Principal;
      try {
        principal = Principal.fromText(form.principal || "2vxsx-fae");
      } catch {
        principal = Principal.fromText("2vxsx-fae");
      }
      const party: Party = {
        id: editParty?.id ?? BigInt(0),
        name: form.name,
        contact: form.contact,
        address: form.address,
        gstNumber: form.gstNumber,
        principal,
      };
      if (editParty) await actor!.updateParty(editParty.id, party);
      else await actor!.createParty(party);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-parties"] });
      toast.success(editParty ? "Party updated" : "Party added");
      setOpen(false);
    },
    onError: () => toast.error("Failed to save party"),
  });

  const { mutate: del } = useMutation({
    mutationFn: (id: bigint) => actor!.deleteParty(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-parties"] });
      toast.success("Party deleted");
    },
    onError: () => toast.error("Failed to delete"),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Parties</h1>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Party
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-tableHeader hover:bg-tableHeader">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>GST</TableHead>
                <TableHead>Address</TableHead>
                <TableHead className="pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : parties.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No parties yet.
                  </TableCell>
                </TableRow>
              ) : (
                parties.map((p) => (
                  <TableRow key={p.id.toString()}>
                    <TableCell className="pl-4 font-medium">{p.name}</TableCell>
                    <TableCell>{p.contact}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {p.gstNumber}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {p.address}
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => del(p.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editParty ? "Edit Party" : "Add Party"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {(
              ["name", "contact", "address", "gstNumber", "principal"] as const
            ).map((field) => (
              <div key={field} className="space-y-1">
                <Label className="capitalize">
                  {field === "gstNumber"
                    ? "GST Number"
                    : field === "principal"
                      ? "Principal (optional)"
                      : field}
                </Label>
                <Input
                  value={form[field]}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, [field]: e.target.value }))
                  }
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => save()} disabled={isPending}>
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
