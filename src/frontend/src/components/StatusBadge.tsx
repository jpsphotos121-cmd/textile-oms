import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "../backend.d";

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  pending: {
    label: "Pending",
    className: "bg-amber-100 text-amber-800 hover:bg-amber-100",
  },
  sentToSupplier: {
    label: "Sent to Supplier",
    className: "bg-blue-100 text-blue-800 hover:bg-blue-100",
  },
  partiallyDispatched: {
    label: "Partial Dispatch",
    className: "bg-orange-100 text-orange-800 hover:bg-orange-100",
  },
  fullyDispatched: {
    label: "Dispatched",
    className: "bg-green-100 text-green-800 hover:bg-green-100",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-gray-100 text-gray-500 hover:bg-gray-100",
  },
};

export function StatusBadge({ status }: { status: OrderStatus | string }) {
  const config = STATUS_CONFIG[status as string] ?? {
    label: String(status),
    className: "bg-gray-100 text-gray-600",
  };
  return (
    <Badge
      variant="secondary"
      className={`text-xs font-medium rounded-full px-2.5 py-0.5 ${config.className}`}
    >
      {config.label}
    </Badge>
  );
}

export const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "sentToSupplier", label: "Sent to Supplier" },
  { value: "partiallyDispatched", label: "Partially Dispatched" },
  { value: "fullyDispatched", label: "Fully Dispatched" },
  { value: "cancelled", label: "Cancelled" },
];
