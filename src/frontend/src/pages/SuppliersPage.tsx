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
import type { Supplier } from "../backend.d";
import { useActor } from "../hooks/useActor";

const EMPTY: Omit<Supplier, "id" | "principal"> & { principal: string } = {
  name: "",
  contact: "",
  address: "",
  specialization: "",
  principal: "",
};

export function SuppliersPage() {
  const { actor } = useActor();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<Supplier | null>(null);
  const [form, setForm] = useState(EMPTY);

  const { data: suppliers = [], isLoading } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  const openAdd = () => {
    setEditItem(null);
    setForm(EMPTY);
    setOpen(true);
  };
  const openEdit = (s: Supplier) => {
    setEditItem(s);
    setForm({
      name: s.name,
      contact: s.contact,
      address: s.address,
      specialization: s.specialization,
      principal: s.principal.toString(),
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
      const supplier: Supplier = {
        id: editItem?.id ?? BigInt(0),
        name: form.name,
        contact: form.contact,
        address: form.address,
        specialization: form.specialization,
        principal,
      };
      if (editItem) await actor!.updateSupplier(editItem.id, supplier);
      else await actor!.createSupplier(supplier);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-suppliers"] });
      toast.success(editItem ? "Supplier updated" : "Supplier added");
      setOpen(false);
    },
    onError: () => toast.error("Failed to save"),
  });

  const { mutate: del } = useMutation({
    mutationFn: (id: bigint) => actor!.deleteSupplier(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-suppliers"] });
      toast.success("Supplier deleted");
    },
    onError: () => toast.error("Failed to delete"),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Suppliers</h1>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Supplier
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-tableHeader hover:bg-tableHeader">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Specialization</TableHead>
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
              ) : suppliers.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No suppliers yet.
                  </TableCell>
                </TableRow>
              ) : (
                suppliers.map((s) => (
                  <TableRow key={s.id.toString()}>
                    <TableCell className="pl-4 font-medium">{s.name}</TableCell>
                    <TableCell>{s.contact}</TableCell>
                    <TableCell>{s.specialization}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {s.address}
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(s)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => del(s.id)}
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
            <DialogTitle>
              {editItem ? "Edit Supplier" : "Add Supplier"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {(
              [
                "name",
                "contact",
                "address",
                "specialization",
                "principal",
              ] as const
            ).map((field) => (
              <div key={field} className="space-y-1">
                <Label className="capitalize">
                  {field === "principal" ? "Principal (optional)" : field}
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
