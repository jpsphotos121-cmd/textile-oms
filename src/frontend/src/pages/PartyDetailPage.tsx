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

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN");
}

type FilterOption = "all" | "pending" | "dispatched";

interface Props {
  partyId: bigint;
  navigate: (p: AppPage, param?: bigint) => void;
}

export function PartyDetailPage({ partyId, navigate }: Props) {
  const { actor } = useActor();
  const [filter, setFilter] = useState<FilterOption>("all");

  const { data: parties = [], isLoading: partiesLoading } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ["all-orders"],
    queryFn: () => actor!.getAllOrders(),
    enabled: !!actor,
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  const isLoading = partiesLoading || ordersLoading;

  const party = parties.find((p) => p.id === partyId);
  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));

  const partyOrders = orders.filter(
    (o) => o.partyId.toString() === partyId.toString(),
  );

  const totalOrders = partyOrders.length;
  const pendingCount = partyOrders.filter(
    (o) => o.status === "pending" || o.status === "sentToSupplier",
  ).length;
  const dispatchedCount = partyOrders.filter(
    (o) => o.status === "fullyDispatched",
  ).length;

  const filteredOrders = partyOrders.filter((o) => {
    if (filter === "pending")
      return o.status === "pending" || o.status === "sentToSupplier";
    if (filter === "dispatched") return o.status === "fullyDispatched";
    return true;
  });

  const sortedOrders = [...filteredOrders].sort((a, b) =>
    Number(b.date - a.date),
  );

  const kpis = [
    {
      label: "Total Orders",
      value: totalOrders,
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
          data-ocid="party-detail.back.button"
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
            {party?.name ?? `Party #${partyId.toString()}`}
          </h1>
        )}
        <p className="text-muted-foreground text-sm mt-1">Order history</p>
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
      <div className="flex gap-2" data-ocid="party-detail.filter.tab">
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

      {/* Orders Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Orders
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
                  <TableHead className="pl-4">Order ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Suppliers</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedOrders.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center py-8 text-muted-foreground"
                      data-ocid="party-detail.empty_state"
                    >
                      No orders found for this filter.
                    </TableCell>
                  </TableRow>
                ) : (
                  sortedOrders.map((order, idx) => (
                    <TableRow
                      key={order.id.toString()}
                      data-ocid={`party-detail.item.${idx + 1}`}
                    >
                      <TableCell className="pl-4">
                        <button
                          type="button"
                          className="text-blue-600 underline font-medium hover:text-blue-800"
                          onClick={() => navigate("order-detail", order.id)}
                          data-ocid={`party-detail.order.link.${idx + 1}`}
                        >
                          #{order.id.toString()}
                        </button>
                      </TableCell>
                      <TableCell>{formatDate(order.date)}</TableCell>
                      <TableCell>{order.orderLines.length}</TableCell>
                      <TableCell>
                        {order.supplierIds.length > 0
                          ? order.supplierIds
                              .map(
                                (sid) =>
                                  supplierMap.get(sid.toString()) ??
                                  `#${sid.toString()}`,
                              )
                              .join(", ")
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
