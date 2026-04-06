import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, FileText, Printer, Share2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import type { AppPage } from "../App";
import type { OrderStatus } from "../backend.d";
import {
  PartyOrderConfirmationTemplate,
  SupplierOrderFormTemplate,
} from "../components/PrintTemplates";
import { STATUS_OPTIONS, StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

interface Props {
  orderId: bigint | null;
  navigate: (p: AppPage, param?: bigint) => void;
}

function buildSupplierWhatsAppText({
  orderId,
  partyName,
  date,
  lines,
}: {
  orderId: string;
  partyName: string;
  date: string;
  lines: { itemName: string; qty: string; unit: string }[];
}) {
  const itemLines = lines
    .map((l) => `- ${l.itemName} x${l.qty} ${l.unit}`)
    .join("\n");
  return `Order #${orderId} for ${partyName}\nDate: ${date}\nItems:\n${itemLines}\nPlease arrange dispatch. Thank you.`;
}

function buildPartyWhatsAppText({
  orderId,
  partyName,
  date,
  supplierGroups,
}: {
  orderId: string;
  partyName: string;
  date: string;
  supplierGroups: {
    supplierName: string;
    lines: { itemName: string; qty: string; unit: string }[];
  }[];
}) {
  let text = `Order Confirmation #${orderId}\nDear ${partyName},\nDate: ${date}\n`;
  let total = 0;
  for (const group of supplierGroups) {
    text += `\n${group.supplierName}:\n`;
    for (const l of group.lines) {
      text += `- ${l.itemName} x${l.qty} ${l.unit}\n`;
      total++;
    }
  }
  text += `\nTotal items: ${total}\nThank you for your order.`;
  return text;
}

/**
 * Trigger browser print for a specific template element.
 * Uses direct DOM classList manipulation (no React state) so there is
 * zero async delay between "make visible" and "call print".
 */
function triggerPrint(templateId: string, thenWhatsApp = false) {
  const el = document.getElementById(templateId);
  if (!el) {
    toast.error("Print template not found. Please reload and try again.");
    return;
  }

  // Show template
  el.classList.add("active");

  const cleanup = () => {
    el.classList.remove("active");
    if (thenWhatsApp) {
      setTimeout(() => {
        window.open(
          `https://wa.me/?text=${encodeURIComponent("PDF is ready. Please save it, then share via WhatsApp.")}`,
          "_blank",
          "noopener,noreferrer",
        );
      }, 300);
    }
  };

  window.addEventListener("afterprint", cleanup, { once: true });

  // Double requestAnimationFrame guarantees the browser has painted the active
  // template before print is called. setTimeout(0) alone is not enough on mobile.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.print();
    });
  });
}

export function OrderDetailPage({ orderId, navigate }: Props) {
  const { actor } = useActor();
  const qc = useQueryClient();
  // Keep a dummy state just to force re-render when subOrders load
  const [, forceRender] = useState(0);
  const renderedRef = useRef(false);

  const { data: order, isLoading: orderLoading } = useQuery({
    queryKey: ["order", orderId?.toString()],
    queryFn: () => actor!.getOrder(orderId!),
    enabled: !!actor && !!orderId,
  });

  const { data: subOrders = [], isLoading: subLoading } = useQuery({
    queryKey: ["suborders", orderId?.toString()],
    queryFn: () => actor!.getSubOrdersForOrder(orderId!),
    enabled: !!actor && !!orderId,
    select: (data) => {
      // Force re-render once data arrives so template IDs exist in DOM
      if (!renderedRef.current && data.length > 0) {
        renderedRef.current = true;
        setTimeout(() => forceRender((n) => n + 1), 0);
      }
      return data;
    },
  });

  const { data: parties = [] } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  const { data: items = [] } = useQuery({
    queryKey: ["all-items"],
    queryFn: () => actor!.getAllItems(),
    enabled: !!actor,
  });

  // Fetch all design photos to display in PDF
  const { data: allDesignPhotos = [] } = useQuery({
    queryKey: ["all-item-design-photos"],
    queryFn: () => actor!.getAllItemDesignPhotos(),
    enabled: !!actor,
  });

  const designPhotosMap = new Map<string, string[]>(
    allDesignPhotos.map(([id, urls]) => [id.toString(), urls]),
  );

  const partyMap = new Map(parties.map((p) => [p.id.toString(), p]));
  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));
  const itemMap = new Map(items.map((i) => [i.id.toString(), i]));

  const { mutate: updateSubStatus, isPending } = useMutation({
    mutationFn: ({ subId, status }: { subId: bigint; status: OrderStatus }) =>
      actor!.updateSubOrderStatus(subId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["suborders", orderId?.toString()] });
      qc.invalidateQueries({ queryKey: ["all-orders"] });
      toast.success("Status updated");
    },
    onError: () => toast.error("Failed to update status"),
  });

  if (!orderId)
    return <div className="text-muted-foreground">No order selected.</div>;

  const orderIdStr = orderId.toString();
  const partyName = order
    ? (partyMap.get(order.partyId.toString())?.name ?? "\u2014")
    : "\u2014";
  const dateStr = order ? formatDate(order.date) : "\u2014";

  // Stable template IDs based on orderId (no state needed)
  const partyTemplateId = `print-party-${orderIdStr}`;

  // Build party confirmation supplier groups for WhatsApp / print
  const partyConfirmationGroups = subOrders.map((sub) => {
    const sName =
      supplierMap.get(sub.supplierId.toString()) ??
      `Supplier #${sub.supplierId}`;
    return {
      supplierName: sName,
      lines: sub.orderLines.map((line) => {
        const item = itemMap.get(line.itemId.toString());
        return {
          itemName: item?.name ?? `Item #${line.itemId}`,
          qty: line.quantity.toString(),
          unit: line.unit,
        };
      }),
      items: sub.orderLines.map((line) => {
        const item = itemMap.get(line.itemId.toString());
        const photos = designPhotosMap.get(line.itemId.toString()) ?? [];
        return {
          name: item?.name ?? `Item #${line.itemId}`,
          fabricType: item?.fabricType ?? "",
          qty: line.quantity.toString(),
          unit: line.unit,
          designUrl: photos[0],
        };
      }),
    };
  });

  function handlePartyWhatsApp() {
    const text = buildPartyWhatsAppText({
      orderId: orderIdStr,
      partyName,
      date: dateStr,
      supplierGroups: partyConfirmationGroups,
    });
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <>
      {/* ---- Print Templates (always in DOM, off-screen until print) ---- */}
      <PartyOrderConfirmationTemplate
        id={partyTemplateId}
        partyName={partyName}
        orderId={orderIdStr}
        date={dateStr}
        supplierGroups={partyConfirmationGroups.map((g) => ({
          supplierName: g.supplierName,
          items: g.items,
        }))}
      />
      {subOrders.map((sub) => {
        const subIdStr = sub.id.toString();
        const sName =
          supplierMap.get(sub.supplierId.toString()) ??
          `Supplier #${sub.supplierId}`;
        const subItems = sub.orderLines.map((line) => {
          const item = itemMap.get(line.itemId.toString());
          const photos = designPhotosMap.get(line.itemId.toString()) ?? [];
          return {
            name: item?.name ?? `Item #${line.itemId}`,
            fabricType: item?.fabricType ?? "",
            qty: line.quantity.toString(),
            unit: line.unit,
            designUrl: photos[0],
          };
        });
        return (
          <SupplierOrderFormTemplate
            key={subIdStr}
            id={`print-supplier-${orderIdStr}-${subIdStr}`}
            supplierName={sName}
            partyName={partyName}
            orderId={orderIdStr}
            date={dateStr}
            items={subItems}
          />
        );
      })}

      {/* ---- Main UI (hidden during print) ---- */}
      <div className="no-print space-y-6">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("orders")}
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="font-display text-2xl font-bold">
            {orderLoading ? "Loading..." : `Order #${orderIdStr}`}
          </h1>
        </div>

        {orderLoading ? (
          <div className="space-y-2">
            {["a", "b", "c"].map((k) => (
              <Skeleton key={k} className="h-10 w-full" />
            ))}
          </div>
        ) : order ? (
          <>
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <CardTitle className="text-base">Order Summary</CardTitle>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => triggerPrint(partyTemplateId)}
                      data-ocid="order-detail.print_party_button"
                    >
                      <Printer className="h-3.5 w-3.5 mr-1.5" />
                      Print PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-green-700 border-green-600 hover:bg-green-50"
                      onClick={handlePartyWhatsApp}
                      data-ocid="order-detail.party_whatsapp_button"
                    >
                      <Share2 className="h-3.5 w-3.5 mr-1.5" />
                      WA Text
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-green-700 border-green-600 hover:bg-green-50"
                      onClick={() => triggerPrint(partyTemplateId, true)}
                      data-ocid="order-detail.party_pdf_whatsapp_button"
                    >
                      <FileText className="h-3.5 w-3.5 mr-1.5" />
                      WA PDF
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <div className="text-muted-foreground text-xs">Party</div>
                    <div className="font-medium">{partyName}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Date</div>
                    <div className="font-medium">{dateStr}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">
                      Total Items
                    </div>
                    <div className="font-medium">{order.orderLines.length}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground text-xs">Status</div>
                    <div className="mt-0.5">
                      <StatusBadge status={order.status} />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <h2 className="font-semibold text-lg">Supplier Dispatch Lists</h2>

            {subLoading ? (
              <div className="space-y-2">
                {["a", "b"].map((k) => (
                  <Skeleton key={k} className="h-20 w-full" />
                ))}
              </div>
            ) : subOrders.length === 0 ? (
              <p className="text-muted-foreground">No sub-orders found.</p>
            ) : (
              subOrders.map((sub) => {
                const subIdStr = sub.id.toString();
                const sName =
                  supplierMap.get(sub.supplierId.toString()) ??
                  `Supplier #${sub.supplierId}`;
                const supplierTemplateId = `print-supplier-${orderIdStr}-${subIdStr}`;

                const subLines = sub.orderLines.map((line) => {
                  const item = itemMap.get(line.itemId.toString());
                  return {
                    itemName: item?.name ?? `Item #${line.itemId}`,
                    qty: line.quantity.toString(),
                    unit: line.unit,
                  };
                });

                function handleSupplierWhatsApp() {
                  const text = buildSupplierWhatsAppText({
                    orderId: orderIdStr,
                    partyName,
                    date: dateStr,
                    lines: subLines,
                  });
                  window.open(
                    `https://wa.me/?text=${encodeURIComponent(text)}`,
                    "_blank",
                    "noopener,noreferrer",
                  );
                }

                return (
                  <Card key={subIdStr} className="border-l-4 border-l-primary">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <CardTitle className="text-base">{sName}</CardTitle>
                        <div className="flex items-center gap-2 flex-wrap">
                          <StatusBadge status={sub.status} />
                          <Select
                            value={sub.status}
                            onValueChange={(val) =>
                              updateSubStatus({
                                subId: sub.id,
                                status: val as OrderStatus,
                              })
                            }
                            disabled={isPending}
                          >
                            <SelectTrigger className="w-48 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {STATUS_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => triggerPrint(supplierTemplateId)}
                            data-ocid="order-detail.supplier_print_button"
                          >
                            <Printer className="h-3.5 w-3.5 mr-1" />
                            Print PDF
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-700 border-green-600 hover:bg-green-50"
                            onClick={handleSupplierWhatsApp}
                            data-ocid="order-detail.supplier_whatsapp_button"
                          >
                            <Share2 className="h-3.5 w-3.5 mr-1" />
                            WA Text
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-700 border-green-600 hover:bg-green-50"
                            onClick={() =>
                              triggerPrint(supplierTemplateId, true)
                            }
                            data-ocid="order-detail.supplier_pdf_whatsapp_button"
                          >
                            <FileText className="h-3.5 w-3.5 mr-1" />
                            WA PDF
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-muted-foreground text-xs border-b border-border">
                            <th className="text-left pb-1">Item</th>
                            <th className="text-left pb-1">Fabric Type</th>
                            <th className="text-right pb-1">Qty</th>
                            <th className="text-right pb-1">Unit</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sub.orderLines.map((line) => {
                            const item = itemMap.get(line.itemId.toString());
                            return (
                              <tr
                                key={line.itemId.toString()}
                                className="border-b border-border last:border-0"
                              >
                                <td className="py-1.5">
                                  {item?.name ?? `Item #${line.itemId}`}
                                </td>
                                <td className="py-1.5 text-muted-foreground">
                                  {item?.fabricType ?? "\u2014"}
                                </td>
                                <td className="py-1.5 text-right font-medium">
                                  {line.quantity.toString()}
                                </td>
                                <td className="py-1.5 text-right text-muted-foreground">
                                  {line.unit}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </>
        ) : (
          <p className="text-muted-foreground">Order not found.</p>
        )}
      </div>
    </>
  );
}
