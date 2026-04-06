import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Share2,
} from "lucide-react";
import { Fragment, useState } from "react";
import type { UserProfile } from "../backend.d";
import { StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN");
}

interface Props {
  userProfile: UserProfile | null;
}

// Per-order sub-order fetcher — only enabled when that order is expanded
function useOrderSubOrders(orderId: string, enabled: boolean) {
  const { actor } = useActor();
  return useQuery({
    queryKey: ["order-suborders", orderId],
    queryFn: () => actor!.getSubOrdersForOrder(BigInt(orderId)),
    enabled: !!actor && enabled,
  });
}

// Expanded row content with supplier-grouped lines
function ExpandedOrderRow({
  orderId,
  orderDate,
  orderStatus,
  orderLines,
  itemMap,
  supplierMap,
}: {
  orderId: string;
  orderDate: string;
  orderStatus: string;
  orderLines: Array<{
    itemId: bigint;
    supplierIdCached: bigint;
    unit: string;
    quantity: bigint;
  }>;
  itemMap: Map<string, { name: string }>;
  supplierMap: Map<string, string>;
}) {
  const { data: subOrders = [], isLoading } = useOrderSubOrders(orderId, true);

  // Group order lines by supplier
  const grouped = new Map<string, typeof orderLines>();
  for (const line of orderLines) {
    const key = line.supplierIdCached.toString();
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(line);
  }

  // Build sub-order status map keyed by supplierId
  const subStatusMap = new Map<string, string>();
  for (const sub of subOrders) {
    subStatusMap.set(sub.supplierId.toString(), sub.status);
  }

  function handleWhatsApp() {
    let text = `My Order #${orderId} Status: ${orderStatus}\nDate: ${orderDate}\n`;
    for (const [suppKey, lines] of grouped.entries()) {
      const supplierName = supplierMap.get(suppKey) ?? `Supplier #${suppKey}`;
      text += `\n${supplierName}:\n`;
      for (const line of lines) {
        const itemName =
          itemMap.get(line.itemId.toString())?.name ?? `Item #${line.itemId}`;
        text += `- ${itemName} x${line.quantity} ${line.unit}\n`;
      }
    }
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <div className="space-y-3">
      {isLoading && (
        <div className="space-y-1">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-5 w-full" />
        </div>
      )}
      {Array.from(grouped.entries()).map(([suppKey, lines]) => {
        const supplierName = supplierMap.get(suppKey) ?? `Supplier #${suppKey}`;
        const subStatus = subStatusMap.get(suppKey);
        return (
          <div key={suppKey}>
            <div className="flex items-center gap-2 mb-1.5 px-2 py-1 bg-muted/50 rounded">
              <span className="text-sm font-semibold">{supplierName}</span>
              {subStatus && <StatusBadge status={subStatus} />}
            </div>
            <div className="space-y-1 pl-2">
              {lines.map((line) => {
                const item = itemMap.get(line.itemId.toString());
                return (
                  <div
                    key={line.itemId.toString()}
                    className="flex justify-between text-sm"
                  >
                    <span>{item?.name ?? `Item #${line.itemId}`}</span>
                    <span className="text-muted-foreground">
                      {line.quantity.toString()} {line.unit}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* WhatsApp share button */}
      {!isLoading && grouped.size > 0 && (
        <div className="pt-2 border-t border-border">
          <Button
            variant="outline"
            size="sm"
            className="text-green-700 border-green-600 hover:bg-green-50"
            onClick={handleWhatsApp}
            data-ocid="party-orders.whatsapp_button"
          >
            <Share2 className="h-3.5 w-3.5 mr-1.5" />
            Share via WhatsApp
          </Button>
        </div>
      )}
    </div>
  );
}

export function PartyViewPage({ userProfile }: Props) {
  const { actor } = useActor();
  const [expandedOrders, setExpandedOrders] = useState<Set<string>>(new Set());

  const partyId =
    userProfile?.entityType.__kind__ === "party"
      ? userProfile.entityType.party
      : null;

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["party-orders", partyId?.toString()],
    queryFn: () => actor!.getOrdersByParty(partyId!),
    enabled: !!actor && !!partyId,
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

  const itemMap = new Map(items.map((i) => [i.id.toString(), i]));
  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));
  const sorted = [...orders].sort((a, b) => Number(b.date - a.date));

  // KPI stats
  const totalOrders = orders.length;
  const pendingOrders = orders.filter(
    (o) => o.status === "pending" || o.status === "sentToSupplier",
  ).length;
  const dispatchedOrders = orders.filter(
    (o) => o.status === "fullyDispatched",
  ).length;

  const toggleExpand = (id: string) => {
    setExpandedOrders((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">My Orders</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Welcome, {userProfile?.name}
        </p>
      </div>

      {/* KPI strip */}
      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-3 divide-x divide-border">
            <div className="p-4 flex items-start gap-3">
              <ClipboardList className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <div className="text-2xl font-bold">
                  {isLoading ? "—" : totalOrders}
                </div>
                <div className="text-xs text-muted-foreground">
                  Total Orders
                </div>
              </div>
            </div>
            <div className="p-4 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-500 mt-0.5" />
              <div>
                <div className="text-2xl font-bold">
                  {isLoading ? "—" : pendingOrders}
                </div>
                <div className="text-xs text-muted-foreground">Pending</div>
              </div>
            </div>
            <div className="p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-green-500 mt-0.5" />
              <div>
                <div className="text-2xl font-bold">
                  {isLoading ? "—" : dispatchedOrders}
                </div>
                <div className="text-xs text-muted-foreground">Dispatched</div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c", "d"].map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : sorted.length === 0 ? (
            <div
              className="text-center py-12 text-muted-foreground"
              data-ocid="party-orders.empty_state"
            >
              No orders found.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4 w-8" />
                  <TableHead>Order ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((order) => {
                  const id = order.id.toString();
                  const expanded = expandedOrders.has(id);
                  const dateStr = formatDate(order.date);
                  return (
                    <Fragment key={id}>
                      <TableRow
                        className="cursor-pointer"
                        onClick={() => toggleExpand(id)}
                        data-ocid={`party-orders.item.${id}`}
                      >
                        <TableCell className="pl-4">
                          {expanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium">#{id}</TableCell>
                        <TableCell>{dateStr}</TableCell>
                        <TableCell>{order.orderLines.length}</TableCell>
                        <TableCell>
                          <StatusBadge status={order.status} />
                        </TableCell>
                      </TableRow>
                      {expanded && (
                        <TableRow>
                          <TableCell
                            colSpan={5}
                            className="bg-muted/30 px-8 py-4"
                          >
                            <ExpandedOrderRow
                              orderId={id}
                              orderDate={dateStr}
                              orderStatus={order.status}
                              orderLines={order.orderLines}
                              itemMap={itemMap}
                              supplierMap={supplierMap}
                            />
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
