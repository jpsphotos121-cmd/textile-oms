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
import type { AppPage } from "../App";
import { StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN");
}

interface Props {
  navigate: (p: AppPage, param?: bigint) => void;
}

export function OrdersPage({ navigate }: Props) {
  const { actor } = useActor();

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["all-orders"],
    queryFn: () => actor!.getAllOrders(),
    enabled: !!actor,
  });

  const { data: parties = [] } = useQuery({
    queryKey: ["all-parties"],
    queryFn: () => actor!.getAllParties(),
    enabled: !!actor,
  });

  const partyMap = new Map(parties.map((p) => [p.id.toString(), p.name]));
  const sorted = [...orders].sort((a, b) => Number(b.date - a.date));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Orders</h1>
        <Button onClick={() => navigate("new-order")}>New Order</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {["a", "b", "c", "d", "e", "f"].map((k) => (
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
                  <TableHead>Suppliers</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center py-10 text-muted-foreground"
                    >
                      No orders yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  sorted.map((order) => (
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
                      <TableCell>{order.supplierIds.length}</TableCell>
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
    </div>
  );
}
