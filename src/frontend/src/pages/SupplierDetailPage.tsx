import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ChevronLeft, ClipboardList, Package, Truck } from "lucide-react";
import { useState } from "react";
import type { AppPage } from "../App";
import { StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

type FilterOption = "all" | "pending" | "dispatched";

interface Props {
  supplierId: bigint;
  navigate: (p: AppPage, param?: bigint) => void;
}

export function SupplierDetailPage({ supplierId, navigate }: Props) {
  const { actor } = useActor();
  const [filter, setFilter] = useState<FilterOption>("all");

  const { data: suppliers = [], isLoading: suppliersLoading } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  const { data: subOrders = [], isLoading: subOrdersLoading } = useQuery({
    queryKey: ["suborders-by-supplier", supplierId.toString()],
    queryFn: () => actor!.getSubOrdersBySupplier(supplierId),
    enabled: !!actor,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["all-orders"],
    queryFn: () => actor!.getAllOrders(),
    enabled: !!actor,
  });

  const { data: parties = [] } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const isLoading = suppliersLoading || subOrdersLoading || ordersLoading;

  const supplier = suppliers.find((s) => s.id === supplierId);
  const orderMap = new Map(orders.map((o) => [o.id.toString(), o]));
  const partyMap = new Map(parties.map((p) => [p.id.toString(), p.name]));

  const totalSubOrders = subOrders.length;
  const pendingCount = subOrders.filter(
    (s) => s.status === "pending" || s.status === "sentToSupplier",
  ).length;
  const dispatchedCount = subOrders.filter(
    (s) => s.status === "fullyDispatched",
  ).length;

  const filteredSubOrders = subOrders.filter((s) => {
    if (filter === "pending")
      return s.status === "pending" || s.status === "sentToSupplier";
    if (filter === "dispatched") return s.status === "fullyDispatched";
    return true;
  });

  const kpis = [
    {
      label: "Total Sub-orders",
      value: totalSubOrders,
      icon: <ClipboardList className="h-5 w-5 text-primary" />,
    },
    {
      label: "Pending",
      value: pendingCount,
      icon: <Package className="h-5 w-5 text-amber-500" />,
    },
    {
      label: "Dispatched",
      value: dispatchedCount,
      icon: <Truck className="h-5 w-5 text-green-600" />,
    },
  ];

  const filterButtons: { key: FilterOption; label: string }[] = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "dispatched", label: "Dispatched" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <button
          type="button"
          data-ocid="supplier-detail.back.button"
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
          onClick={() => navigate("dashboard")}
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
        {isLoading ? (
          <Skeleton className="h-8 w-48" />
        ) : (
          <h1 className="font-display text-3xl font-bold">
            {supplier?.name ?? `Supplier #${supplierId.toString()}`}
          </h1>
        )}
        <p className="text-muted-foreground text-sm mt-1">Dispatch history</p>
      </div>

      {/* KPI Strip */}
      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-3 divide-x divide-border">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="p-5 flex items-start gap-3">
                <div className="mt-0.5">{kpi.icon}</div>
                <div>
                  <div className="text-2xl font-bold">
                    {isLoading ? "—" : kpi.value}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {kpi.label}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filter Buttons */}
      <div className="flex gap-2" data-ocid="supplier-detail.filter.tab">
        {filterButtons.map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setFilter(btn.key)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              filter === btn.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary hover:text-foreground"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Sub-orders Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Sub-orders
            {filter !== "all" && (
              <span className="ml-2 text-muted-foreground font-normal text-sm">
                ({filter === "pending" ? "Pending" : "Dispatched"})
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c", "d"].map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4">Sub-order ID</TableHead>
                  <TableHead>Order ID</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSubOrders.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-8 text-muted-foreground"
                      data-ocid="supplier-detail.empty_state"
                    >
                      No sub-orders found for this filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredSubOrders.map((sub, idx) => {
                    const parentOrder = orderMap.get(sub.orderId.toString());
                    const partyName = parentOrder
                      ? (partyMap.get(parentOrder.partyId.toString()) ?? "—")
                      : "—";
                    return (
                      <TableRow
                        key={sub.id.toString()}
                        data-ocid={`supplier-detail.item.${idx + 1}`}
                      >
                        <TableCell className="pl-4 font-medium">
                          #{sub.id.toString()}
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            className="text-blue-600 underline font-medium hover:text-blue-800"
                            onClick={() =>
                              navigate("order-detail", sub.orderId)
                            }
                            data-ocid={`supplier-detail.order.link.${idx + 1}`}
                          >
                            #{sub.orderId.toString()}
                          </button>
                        </TableCell>
                        <TableCell>{partyName}</TableCell>
                        <TableCell>{sub.orderLines.length}</TableCell>
                        <TableCell>
                          <StatusBadge status={sub.status} />
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
