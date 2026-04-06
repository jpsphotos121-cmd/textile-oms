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
import {
  AlertCircle,
  CheckCircle2,
  Package,
  Printer,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import type { OrderStatus, UserProfile } from "../backend.d";
import { SupplierOrderFormTemplate } from "../components/PrintTemplates";
import { STATUS_OPTIONS, StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

interface Props {
  userProfile: UserProfile | null;
}

/**
 * Trigger print for a specific template element using direct DOM classList
 * manipulation (no React state), so there is zero async delay.
 */
function triggerPrint(templateId: string) {
  const el = document.getElementById(templateId);
  if (!el) {
    toast.error("Print template not found. Please reload and try again.");
    return;
  }
  el.classList.add("active");
  window.addEventListener("afterprint", () => el.classList.remove("active"), {
    once: true,
  });
  setTimeout(() => window.print(), 80);
}

export function SupplierViewPage({ userProfile }: Props) {
  const { actor } = useActor();
  const qc = useQueryClient();

  const supplierId =
    userProfile?.entityType.__kind__ === "supplier"
      ? userProfile.entityType.supplier
      : null;

  const supplierName = userProfile?.name ?? "";

  const { data: subOrders = [], isLoading } = useQuery({
    queryKey: ["supplier-suborders", supplierId?.toString()],
    queryFn: () => actor!.getSubOrdersBySupplier(supplierId!),
    enabled: !!actor && !!supplierId,
  });

  const { data: items = [] } = useQuery({
    queryKey: ["all-items"],
    queryFn: () => actor!.getAllItems(),
    enabled: !!actor,
  });

  const itemMap = new Map(items.map((i) => [i.id.toString(), i]));

  // KPI stats
  const totalSubOrders = subOrders.length;
  const pendingCount = subOrders.filter(
    (s) => s.status === "pending" || s.status === "sentToSupplier",
  ).length;
  const dispatchedCount = subOrders.filter(
    (s) => s.status === "fullyDispatched",
  ).length;

  const { mutate: updateStatus } = useMutation({
    mutationFn: ({ subId, status }: { subId: bigint; status: OrderStatus }) =>
      actor!.updateSubOrderStatus(subId, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["supplier-suborders"] });
      toast.success("Status updated");
    },
    onError: () => toast.error("Failed to update"),
  });

  function handleWhatsApp(sub: (typeof subOrders)[number], orderIdStr: string) {
    const lines = sub.orderLines.map((line) => {
      const item = itemMap.get(line.itemId.toString());
      return `- ${item?.name ?? `Item #${line.itemId}`} x${line.quantity} ${line.unit}`;
    });
    const text = `Order #${orderIdStr}\nSupplier: ${supplierName}\nItems:\n${lines.join("\n")}\nPlease arrange dispatch. Thank you.`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <>
      {/* Print templates — always in DOM, off-screen, shown only when .active is added */}
      {subOrders.map((sub) => {
        const subIdStr = sub.id.toString();
        const templateId = `supplier-view-print-${subIdStr}`;
        const subItems = sub.orderLines.map((line) => {
          const item = itemMap.get(line.itemId.toString());
          return {
            name: item?.name ?? `Item #${line.itemId}`,
            fabricType: item?.fabricType ?? "",
            qty: line.quantity.toString(),
            unit: line.unit,
          };
        });
        return (
          <SupplierOrderFormTemplate
            key={subIdStr}
            id={templateId}
            supplierName={supplierName}
            partyName={`Order #${sub.orderId.toString()}`}
            orderId={sub.orderId.toString()}
            date={new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
            items={subItems}
          />
        );
      })}

      {/* Main UI */}
      <div className="no-print space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">My Dispatches</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Welcome, {userProfile?.name}
          </p>
        </div>

        {/* KPI strip */}
        <Card>
          <CardContent className="p-0">
            <div className="grid grid-cols-3 divide-x divide-border">
              <div className="p-4 flex items-start gap-3">
                <Package className="h-5 w-5 text-primary mt-0.5" />
                <div>
                  <div className="text-2xl font-bold">
                    {isLoading ? "—" : totalSubOrders}
                  </div>
                  <div className="text-xs text-muted-foreground">Total</div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5" />
                <div>
                  <div className="text-2xl font-bold">
                    {isLoading ? "—" : pendingCount}
                  </div>
                  <div className="text-xs text-muted-foreground">Pending</div>
                </div>
              </div>
              <div className="p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
                <div>
                  <div className="text-2xl font-bold">
                    {isLoading ? "—" : dispatchedCount}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Dispatched
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {isLoading ? (
          <div className="space-y-3">
            {["a", "b", "c"].map((k) => (
              <Skeleton key={k} className="h-24 w-full" />
            ))}
          </div>
        ) : subOrders.length === 0 ? (
          <div
            className="text-center py-12 text-muted-foreground"
            data-ocid="supplier-dispatches.empty_state"
          >
            No dispatch lists found.
          </div>
        ) : (
          subOrders.map((sub) => {
            const subIdStr = sub.id.toString();
            const orderIdStr = sub.orderId.toString();
            const templateId = `supplier-view-print-${subIdStr}`;
            return (
              <Card
                key={subIdStr}
                className="border-l-4 border-l-primary"
                data-ocid="supplier-dispatches.card"
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <CardTitle className="text-base">
                        Order #{orderIdStr}
                      </CardTitle>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Sub-order #{subIdStr} · {sub.orderLines.length} item
                        {sub.orderLines.length !== 1 ? "s" : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={sub.status} />
                      <Select
                        value={sub.status}
                        onValueChange={(val) =>
                          updateStatus({
                            subId: sub.id,
                            status: val as OrderStatus,
                          })
                        }
                      >
                        <SelectTrigger className="w-44 h-8 text-xs">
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
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-muted-foreground text-xs border-b border-border">
                        <th className="text-left pb-1">Item</th>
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

                  {/* Action bar */}
                  <div className="mt-3 pt-3 border-t border-border flex gap-2 flex-wrap">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => triggerPrint(templateId)}
                      data-ocid="supplier-dispatches.print_button"
                    >
                      <Printer className="h-3.5 w-3.5 mr-1.5" />
                      Print Order
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="text-green-700 border-green-600 hover:bg-green-50"
                      onClick={() => handleWhatsApp(sub, orderIdStr)}
                      data-ocid="supplier-dispatches.whatsapp_button"
                    >
                      <Share2 className="h-3.5 w-3.5 mr-1.5" />
                      Share WhatsApp
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </>
  );
}
