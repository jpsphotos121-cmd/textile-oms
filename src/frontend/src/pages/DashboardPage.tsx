import { Button } from "@/components/ui/button";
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
import { AlertCircle, ClipboardList, Truck, Users } from "lucide-react";
import type { AppPage } from "../App";
import { StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN");
}

interface Props {
  navigate: (p: AppPage, param?: bigint) => void;
}

export function DashboardPage({ navigate }: Props) {
  const { actor } = useActor();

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

  const { data: suppliers = [] } = useQuery({
    queryKey: ["all-suppliers"],
    queryFn: () => actor!.getAllSuppliers(),
    enabled: !!actor,
  });

  // Fetch all sub-orders per supplier in one parallel batch
  const { data: allSubOrders = [], isLoading: subOrdersLoading } = useQuery({
    queryKey: [
      "all-suborders-by-supplier",
      suppliers.map((s) => s.id.toString()).join(","),
    ],
    queryFn: async () => {
      const results = await Promise.all(
        suppliers.map((s) => actor!.getSubOrdersBySupplier(s.id)),
      );
      return results.flat();
    },
    enabled: !!actor && suppliers.length > 0,
  });

  const pending = orders.filter(
    (o) => o.status === "pending" || o.status === "sentToSupplier",
  ).length;
  const partyMap = new Map(parties.map((p) => [p.id.toString(), p.name]));
  const supplierMap = new Map(suppliers.map((s) => [s.id.toString(), s.name]));
  const recentOrders = [...orders]
    .sort((a, b) => Number(b.date - a.date))
    .slice(0, 10);

  const kpis = [
    {
      label: "Total Orders",
      value: orders.length,
      icon: <ClipboardList className="h-5 w-5 text-primary" />,
    },
    {
      label: "Pending Dispatches",
      value: pending,
      icon: <AlertCircle className="h-5 w-5 text-amber-500" />,
    },
    {
      label: "Active Parties",
      value: parties.length,
      icon: <Users className="h-5 w-5 text-primary" />,
    },
    {
      label: "Active Suppliers",
      value: suppliers.length,
      icon: <Truck className="h-5 w-5 text-primary" />,
    },
  ];

  // --- Party Summary (client-side aggregation) ---
  type PartyStat = {
    partyId: bigint;
    name: string;
    total: number;
    pendingCount: number;
    dispatched: number;
  };
  const partyStatsMap = new Map<string, PartyStat>();
  for (const o of orders) {
    const key = o.partyId.toString();
    if (!partyStatsMap.has(key)) {
      partyStatsMap.set(key, {
        partyId: o.partyId,
        name: partyMap.get(key) ?? `Party #${key}`,
        total: 0,
        pendingCount: 0,
        dispatched: 0,
      });
    }
    const stat = partyStatsMap.get(key)!;
    stat.total += 1;
    if (o.status === "pending" || o.status === "sentToSupplier")
      stat.pendingCount += 1;
    if (o.status === "fullyDispatched") stat.dispatched += 1;
  }
  const partyStats = Array.from(partyStatsMap.values()).sort(
    (a, b) => b.total - a.total,
  );

  // --- Supplier Pending Summary (from batched sub-orders) ---
  type SupplierStat = {
    supplierId: bigint;
    name: string;
    total: number;
    pendingCount: number;
    dispatched: number;
  };
  const supplierStatsMap = new Map<string, SupplierStat>();
  for (const sub of allSubOrders) {
    const key = sub.supplierId.toString();
    if (!supplierStatsMap.has(key)) {
      supplierStatsMap.set(key, {
        supplierId: sub.supplierId,
        name: supplierMap.get(key) ?? `Supplier #${key}`,
        total: 0,
        pendingCount: 0,
        dispatched: 0,
      });
    }
    const stat = supplierStatsMap.get(key)!;
    stat.total += 1;
    if (sub.status === "pending" || sub.status === "sentToSupplier")
      stat.pendingCount += 1;
    if (sub.status === "fullyDispatched") stat.dispatched += 1;
  }
  const supplierStats = Array.from(supplierStatsMap.values())
    .filter((s) => s.total > 0)
    .sort((a, b) => b.pendingCount - a.pendingCount);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Agent Dashboard</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Overview of your textile orders
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y md:divide-y-0 divide-border">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="p-5 flex items-start gap-3">
                <div className="mt-0.5">{kpi.icon}</div>
                <div>
                  <div className="text-2xl font-bold">
                    {ordersLoading ? "—" : kpi.value}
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

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Recent Orders</CardTitle>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate("orders")}
            >
              View all
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {ordersLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c", "d", "e"].map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4">Order ID</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentOrders.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No orders yet.{" "}
                      <button
                        type="button"
                        className="text-primary underline"
                        onClick={() => navigate("new-order")}
                      >
                        Create one
                      </button>
                    </TableCell>
                  </TableRow>
                ) : (
                  recentOrders.map((order) => (
                    <TableRow key={order.id.toString()}>
                      <TableCell className="pl-4">
                        <button
                          type="button"
                          className="text-blue-600 underline font-medium"
                          onClick={() => navigate("order-detail", order.id)}
                        >
                          #{order.id.toString()}
                        </button>
                      </TableCell>
                      <TableCell>
                        {partyMap.get(order.partyId.toString()) ?? "—"}
                      </TableCell>
                      <TableCell>{formatDate(order.date)}</TableCell>
                      <TableCell>{order.orderLines.length}</TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate("order-detail", order.id)}
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Party Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Party Summary</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {ordersLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c"].map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4">Party Name</TableHead>
                  <TableHead className="text-right">Total Orders</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                  <TableHead className="text-right pr-4">Dispatched</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {partyStats.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No party data yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  partyStats.map((stat) => (
                    <TableRow key={stat.partyId.toString()}>
                      <TableCell className="pl-4 font-medium">
                        <button
                          type="button"
                          className="text-blue-600 underline font-medium hover:text-blue-800"
                          onClick={() => navigate("party-detail", stat.partyId)}
                          data-ocid="dashboard.party.link"
                        >
                          {stat.name}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">{stat.total}</TableCell>
                      <TableCell className="text-right">
                        {stat.pendingCount > 0 ? (
                          <span className="text-amber-600 font-medium">
                            {stat.pendingCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        {stat.dispatched > 0 ? (
                          <span className="text-green-600 font-medium">
                            {stat.dispatched}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Supplier Pending Summary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Pending by Supplier</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {subOrdersLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c"].map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4">Supplier Name</TableHead>
                  <TableHead className="text-right">Total Sub-orders</TableHead>
                  <TableHead className="text-right">Pending</TableHead>
                  <TableHead className="text-right pr-4">Dispatched</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {supplierStats.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="text-center py-8 text-muted-foreground"
                    >
                      No supplier dispatch data yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  supplierStats.map((stat) => (
                    <TableRow key={stat.supplierId.toString()}>
                      <TableCell className="pl-4 font-medium">
                        <button
                          type="button"
                          className="text-blue-600 underline font-medium hover:text-blue-800"
                          onClick={() =>
                            navigate("supplier-detail", stat.supplierId)
                          }
                          data-ocid="dashboard.supplier.link"
                        >
                          {stat.name}
                        </button>
                      </TableCell>
                      <TableCell className="text-right">{stat.total}</TableCell>
                      <TableCell className="text-right">
                        {stat.pendingCount > 0 ? (
                          <span className="text-amber-600 font-medium">
                            {stat.pendingCount}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right pr-4">
                        {stat.dispatched > 0 ? (
                          <span className="text-green-600 font-medium">
                            {stat.dispatched}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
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
