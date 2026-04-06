import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Loader2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type { AppPage } from "../App";
import type { OrderLineInput } from "../backend.d";
import { useActor } from "../hooks/useActor";

interface CartItem {
  itemId: bigint;
  itemName: string;
  supplierName: string;
  supplierId: bigint;
  unit: string;
  pricePerUnit: number;
  quantity: number;
  selectedDesignUrl?: string;
}

interface Props {
  navigate: (p: AppPage, param?: bigint) => void;
}

export function NewOrderPage({ navigate }: Props) {
  const { actor } = useActor();
  const qc = useQueryClient();

  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [selectedItemId, setSelectedItemId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [savedOrderId, setSavedOrderId] = useState<bigint | null>(null);
  const [subOrderResults, setSubOrderResults] = useState<
    Array<{ supplierName: string; lines: CartItem[] }>
  >([]);
  // Design picker state: which cart index is being edited
  const [designPickerIdx, setDesignPickerIdx] = useState<number | null>(null);

  const { data: parties = [] } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const { data: items = [] } = useQuery({
    queryKey: ["all-items"],
    queryFn: () => actor!.getAllItems(),
    enabled: !!actor,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  // Fetch all item design photos at once
  const { data: allDesignPhotos = [] } = useQuery({
    queryKey: ["all-item-design-photos"],
    queryFn: () => actor!.getAllItemDesignPhotos(),
    enabled: !!actor,
  });

  // Build a map: itemId (string) -> url[]
  const designPhotosMap = new Map<string, string[]>(
    allDesignPhotos.map(([id, urls]) => [id.toString(), urls]),
  );

  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));
  const itemMap = new Map(items.map((i) => [i.id.toString(), i]));

  const addToCart = () => {
    const item = itemMap.get(selectedItemId);
    if (!item) {
      toast.error("Select an item");
      return;
    }
    const qty = Number.parseInt(quantity);
    if (!qty || qty <= 0) {
      toast.error("Enter a valid quantity");
      return;
    }
    const photos = designPhotosMap.get(item.id.toString()) ?? [];
    setCart((prev) => [
      ...prev,
      {
        itemId: item.id,
        itemName: item.name,
        supplierName:
          supplierMap.get(item.supplierId.toString()) ?? "Unknown Supplier",
        supplierId: item.supplierId,
        unit: item.unit,
        pricePerUnit: item.pricePerUnit,
        quantity: qty,
        selectedDesignUrl: photos.length > 0 ? photos[0] : undefined,
      },
    ]);
    setSelectedItemId("");
    setQuantity("1");
  };

  const removeFromCart = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
    if (designPickerIdx === idx) setDesignPickerIdx(null);
  };

  const setDesignForCartItem = (cartIdx: number, url: string | undefined) => {
    setCart((prev) =>
      prev.map((item, i) =>
        i === cartIdx ? { ...item, selectedDesignUrl: url } : item,
      ),
    );
  };

  const { mutate: saveOrder, isPending } = useMutation({
    mutationFn: async () => {
      if (!selectedPartyId) throw new Error("Select a party");
      if (cart.length === 0) throw new Error("Add at least one item");
      const orderLines: OrderLineInput[] = cart.map((c) => ({
        itemId: c.itemId,
        quantity: BigInt(c.quantity),
      }));
      const orderId = await actor!.createOrder({
        partyId: BigInt(selectedPartyId),
        orderLines,
      });
      const subOrders = await actor!.getSubOrdersForOrder(orderId);
      const grouped = subOrders.map((sub) => ({
        supplierName:
          supplierMap.get(sub.supplierId.toString()) ??
          `Supplier #${sub.supplierId}`,
        lines: sub.orderLines.map((line) => {
          const ci = cart.find((c) => c.itemId === line.itemId);
          return (
            ci ?? {
              itemId: line.itemId,
              itemName: `Item #${line.itemId}`,
              supplierName: "",
              supplierId: sub.supplierId,
              unit: line.unit,
              pricePerUnit: 0,
              quantity: Number(line.quantity),
            }
          );
        }),
      }));
      return { orderId, grouped };
    },
    onSuccess: ({ orderId, grouped }) => {
      setSavedOrderId(orderId);
      setSubOrderResults(grouped);
      setCart([]);
      setSelectedPartyId("");
      qc.invalidateQueries({ queryKey: ["all-orders"] });
      toast.success("Order saved and auto-segregated!");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const cartBySupplier = cart.reduce<Record<string, CartItem[]>>(
    (acc, item) => {
      const key = item.supplierName;
      if (!acc[key]) acc[key] = [];
      acc[key].push(item);
      return acc;
    },
    {},
  );

  if (savedOrderId) {
    return (
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-3">
          <CheckCircle className="h-6 w-6 text-green-600" />
          <h1 className="font-display text-2xl font-bold">
            Order #{savedOrderId.toString()} Saved!
          </h1>
        </div>
        <p className="text-muted-foreground">
          Auto-segregated into {subOrderResults.length} supplier dispatch
          list(s):
        </p>
        {subOrderResults.map((sr) => (
          <Card key={sr.supplierName} className="border-l-4 border-l-primary">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Dispatch to: {sr.supplierName}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1">
                {sr.lines.map((line) => (
                  <li
                    key={line.itemId.toString()}
                    className="text-sm flex justify-between"
                  >
                    <span>{line.itemName}</span>
                    <span className="text-muted-foreground">
                      {line.quantity} {line.unit}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
        <div className="flex gap-3">
          <Button
            onClick={() => {
              setSavedOrderId(null);
              setSubOrderResults([]);
            }}
          >
            New Order
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate("order-detail", savedOrderId)}
          >
            View Order
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold">New Order</h1>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Order Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Party (Buyer)</Label>
                <Select
                  value={selectedPartyId}
                  onValueChange={setSelectedPartyId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select party..." />
                  </SelectTrigger>
                  <SelectContent>
                    {parties.map((p) => (
                      <SelectItem key={p.id.toString()} value={p.id.toString()}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Add Items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Item</Label>
                <Select
                  value={selectedItemId}
                  onValueChange={setSelectedItemId}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select item..." />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem
                        key={item.id.toString()}
                        value={item.id.toString()}
                      >
                        {item.name} &mdash;{" "}
                        {supplierMap.get(item.supplierId.toString()) ?? "?"} (
                        {item.unit})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Quantity</Label>
                <Input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Enter quantity"
                />
              </div>
              <Button onClick={addToCart} className="w-full">
                <Plus className="h-4 w-4 mr-2" /> Add to Cart
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Cart ({cart.length} items)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {cart.length === 0 ? (
                <p className="text-muted-foreground text-sm text-center py-6">
                  No items added yet
                </p>
              ) : (
                <div className="space-y-4">
                  {Object.entries(cartBySupplier).map(
                    ([supplier, supplierItems]) => (
                      <div key={supplier}>
                        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                          {supplier}
                        </div>
                        {supplierItems.map((item) => {
                          const globalIdx = cart.indexOf(item);
                          const itemPhotos =
                            designPhotosMap.get(item.itemId.toString()) ?? [];
                          return (
                            <div
                              key={`${item.itemId.toString()}-${globalIdx}`}
                              className="py-2 border-b border-border last:border-0"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <div className="text-sm font-medium">
                                    {item.itemName}
                                  </div>
                                  <div className="text-xs text-muted-foreground">
                                    {item.quantity} {item.unit} &middot; &#8377;
                                    {item.pricePerUnit}/unit
                                  </div>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => removeFromCart(globalIdx)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>

                              {/* Design picker */}
                              {itemPhotos.length > 0 && (
                                <div className="mt-2">
                                  <div className="text-xs text-muted-foreground mb-1">
                                    Select design:
                                  </div>
                                  <div className="flex gap-2 flex-wrap">
                                    {itemPhotos.map((url, pi) => (
                                      <button
                                        key={url}
                                        type="button"
                                        onClick={() =>
                                          setDesignForCartItem(
                                            globalIdx,
                                            item.selectedDesignUrl === url
                                              ? undefined
                                              : url,
                                          )
                                        }
                                        className={`relative border-2 rounded overflow-hidden ${
                                          item.selectedDesignUrl === url
                                            ? "border-primary"
                                            : "border-transparent"
                                        }`}
                                      >
                                        <img
                                          src={url}
                                          alt={`Design ${pi + 1}`}
                                          className="h-14 w-14 object-cover"
                                        />
                                        {item.selectedDesignUrl === url && (
                                          <div className="absolute inset-0 bg-primary/20 flex items-center justify-center">
                                            <span className="text-primary text-xs font-bold">
                                              &#10003;
                                            </span>
                                          </div>
                                        )}
                                      </button>
                                    ))}
                                    {item.selectedDesignUrl && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setDesignForCartItem(
                                            globalIdx,
                                            undefined,
                                          )
                                        }
                                        className="text-xs text-muted-foreground underline self-end"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ),
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {cart.length > 0 && (
            <Button
              className="w-full"
              size="lg"
              onClick={() => saveOrder()}
              disabled={isPending || !selectedPartyId}
            >
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save & Auto-Segregate"
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
