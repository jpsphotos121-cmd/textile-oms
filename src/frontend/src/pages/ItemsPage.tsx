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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { Item } from "../backend.d";
import { useActor } from "../hooks/useActor";

const EMPTY = {
  name: "",
  fabricType: "",
  supplierId: "",
  unit: "",
  pricePerUnit: "",
};

// Reduced size to stay well within Motoko message limits (~2MB per call)
// 300px max dimension, 0.70 JPEG quality => ~15-25KB per image
const MAX_PHOTO_PX = 300;
const JPEG_QUALITY = 0.7;

/** Resize and convert an image File to a base64 data URL. */
function resizeImageToBase64(
  file: File,
  maxPx = MAX_PHOTO_PX,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error("Failed to load image"));
      img.onload = () => {
        const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
      };
      img.src = ev.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function ItemsPage() {
  const { actor } = useActor();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editItem, setEditItem] = useState<Item | null>(null);
  const [form, setForm] = useState(EMPTY);

  // Photo management state
  const [photoDialogItem, setPhotoDialogItem] = useState<Item | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["all-items"],
    queryFn: () => actor!.getAllItems(),
    enabled: !!actor,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  // Fetch design photos for the currently open photo dialog item
  const { data: currentPhotos = [], refetch: refetchPhotos } = useQuery({
    queryKey: ["item-design-photos", photoDialogItem?.id?.toString()],
    queryFn: () => actor!.getItemDesignPhotos(photoDialogItem!.id),
    enabled: !!actor && !!photoDialogItem,
  });

  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));

  const openAdd = () => {
    setEditItem(null);
    setForm(EMPTY);
    setOpen(true);
  };
  const openEdit = (item: Item) => {
    setEditItem(item);
    setForm({
      name: item.name,
      fabricType: item.fabricType,
      supplierId: item.supplierId.toString(),
      unit: item.unit,
      pricePerUnit: item.pricePerUnit.toString(),
    });
    setOpen(true);
  };

  const { mutate: save, isPending } = useMutation({
    mutationFn: async () => {
      const item: Item = {
        id: editItem?.id ?? BigInt(0),
        name: form.name,
        fabricType: form.fabricType,
        supplierId: BigInt(form.supplierId),
        unit: form.unit,
        pricePerUnit: Number.parseFloat(form.pricePerUnit) || 0,
      };
      if (editItem) await actor!.updateItem(editItem.id, item);
      else await actor!.createItem(item);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-items"] });
      toast.success(editItem ? "Item updated" : "Item added");
      setOpen(false);
    },
    onError: () => toast.error("Failed to save item"),
  });

  const { mutate: del } = useMutation({
    mutationFn: (id: bigint) => actor!.deleteItem(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-items"] });
      toast.success("Item deleted");
    },
    onError: () => toast.error("Failed to delete"),
  });

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !photoDialogItem || !actor) return;
    setUploadingPhoto(true);
    try {
      // Resize image and encode as base64 — small size to stay under Motoko limits
      const dataUrl = await resizeImageToBase64(file);
      const updated = [...currentPhotos, dataUrl];
      await actor.saveItemDesignPhotos(photoDialogItem.id, updated);
      await refetchPhotos();
      toast.success("Photo uploaded");
    } catch (err) {
      console.error(err);
      toast.error("Upload failed — please try a smaller image");
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDeletePhoto(url: string) {
    if (!photoDialogItem || !actor) return;
    const updated = currentPhotos.filter((u) => u !== url);
    try {
      await actor.saveItemDesignPhotos(photoDialogItem.id, updated);
      await refetchPhotos();
      toast.success("Photo removed");
    } catch {
      toast.error("Failed to remove photo");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Items</h1>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" />
          Add Item
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="bg-tableHeader hover:bg-tableHeader">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Fabric Type</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Price</TableHead>
                <TableHead className="pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="text-center py-8 text-muted-foreground"
                  >
                    No items yet.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id.toString()}>
                    <TableCell className="pl-4 font-medium">
                      {item.name}
                    </TableCell>
                    <TableCell>{item.fabricType}</TableCell>
                    <TableCell>
                      {supplierMap.get(item.supplierId.toString()) ?? "-"}
                    </TableCell>
                    <TableCell>{item.unit}</TableCell>
                    <TableCell>&#8377;{item.pricePerUnit}</TableCell>
                    <TableCell className="pr-4">
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-blue-600"
                          title="Manage Design Photos"
                          onClick={() => setPhotoDialogItem(item)}
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive"
                          onClick={() => del(item.id)}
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

      {/* Add/Edit Item Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit Item" : "Add Item"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input
                value={form.name}
                onChange={(e) =>
                  setForm((f) => ({ ...f, name: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Fabric Type</Label>
              <Input
                value={form.fabricType}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fabricType: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Supplier</Label>
              <Select
                value={form.supplierId}
                onValueChange={(v) => setForm((f) => ({ ...f, supplierId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select supplier..." />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map((s) => (
                    <SelectItem key={s.id.toString()} value={s.id.toString()}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Unit (e.g. dozen, pcs, meters, kg)</Label>
              <Input
                value={form.unit}
                onChange={(e) =>
                  setForm((f) => ({ ...f, unit: e.target.value }))
                }
                placeholder="pcs"
              />
            </div>
            <div className="space-y-1">
              <Label>Price per Unit (&#8377;)</Label>
              <Input
                type="number"
                value={form.pricePerUnit}
                onChange={(e) =>
                  setForm((f) => ({ ...f, pricePerUnit: e.target.value }))
                }
                placeholder="0"
              />
            </div>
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

      {/* Design Photos Dialog */}
      <Dialog
        open={!!photoDialogItem}
        onOpenChange={(v) => !v && setPhotoDialogItem(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              Design Photos &mdash; {photoDialogItem?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Upload button */}
            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handlePhotoUpload}
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingPhoto}
              >
                {uploadingPhoto ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Upload Photo
                  </>
                )}
              </Button>
              <span className="text-xs text-muted-foreground">
                {currentPhotos.length} photo(s) uploaded
              </span>
            </div>

            {/* Photo grid */}
            {currentPhotos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">
                No design photos yet. Upload some to allow design selection on
                orders.
              </p>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {currentPhotos.map((url, idx) => (
                  <div
                    key={`${idx}-${url.substring(0, 20)}`}
                    className="relative group"
                  >
                    <img
                      src={url}
                      alt={`Design ${idx + 1}`}
                      className="w-full h-24 object-cover rounded border"
                    />
                    <button
                      type="button"
                      onClick={() => handleDeletePhoto(url)}
                      className="absolute top-1 right-1 bg-black/60 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3 text-white" />
                    </button>
                    <div className="text-center text-xs text-muted-foreground mt-1">
                      Design {idx + 1}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button onClick={() => setPhotoDialogItem(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
