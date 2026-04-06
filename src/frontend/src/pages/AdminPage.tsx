import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Principal } from "@icp-sdk/core/principal";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  User,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import type {
  backendInterface as FullBackendInterface,
  Order,
  OrderStatus,
  UserEntry,
  UserRole,
} from "../backend.d";
import { STATUS_OPTIONS, StatusBadge } from "../components/StatusBadge";
import { useActor } from "../hooks/useActor";
import { getAppName, setAppName } from "../lib/appName";
import { ItemsPage } from "./ItemsPage";
import { PartiesPage } from "./PartiesPage";
import { SuppliersPage } from "./SuppliersPage";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const USER_SKELETON_KEYS = ["u-skel-1", "u-skel-2", "u-skel-3"];
const ORDER_SKELETON_KEYS = [
  "o-skel-1",
  "o-skel-2",
  "o-skel-3",
  "o-skel-4",
  "o-skel-5",
];

function truncatePrincipal(p: Principal | string): string {
  const s = p.toString();
  return s.length > 12 ? `${s.slice(0, 8)}...` : s;
}

function formatDate(ts: bigint) {
  return new Date(Number(ts / BigInt(1_000_000))).toLocaleDateString("en-IN");
}

function roleBadge(role: string) {
  if (role === "admin")
    return (
      <Badge className="bg-primary/10 text-primary border-primary/20 hover:bg-primary/10 gap-1">
        <ShieldCheck className="h-3 w-3" />
        Admin
      </Badge>
    );
  if (role === "user")
    return (
      <Badge className="bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-100 gap-1">
        <User className="h-3 w-3" />
        User
      </Badge>
    );
  return (
    <Badge variant="secondary" className="gap-1">
      <ShieldAlert className="h-3 w-3" />
      Guest
    </Badge>
  );
}

function entityLabel(entry: UserEntry): string {
  if (!entry.profile) return "\u2014";
  const et = entry.profile.entityType;
  if (et.__kind__ === "admin") return "Admin";
  if (et.__kind__ === "party") return `Party #${et.party.toString()}`;
  if (et.__kind__ === "supplier") return `Supplier #${et.supplier.toString()}`;
  return "\u2014";
}

// ─── Users Tab ────────────────────────────────────────────────────────────────

interface EditUserState {
  entry: UserEntry;
  role: string;
}

function UsersTab() {
  const { actor: _actor } = useActor();
  // Cast to the full interface from backend.d.ts which includes admin-only methods
  const actor = _actor as unknown as FullBackendInterface | null;
  const qc = useQueryClient();
  const [editState, setEditState] = useState<EditUserState | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<UserEntry | null>(null);

  const {
    data: users = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ["all-users"],
    queryFn: () => actor!.getAllUsers(),
    enabled: !!actor,
  });

  const { mutate: assignRole, isPending: assigning } = useMutation({
    mutationFn: async ({
      principal,
      role,
    }: { principal: Principal; role: string }) => {
      await actor!.assignCallerUserRole(principal, role as UserRole);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Role updated successfully");
      setEditState(null);
    },
    onError: () => toast.error("Failed to update role"),
  });

  const { mutate: revokeAccess, isPending: revoking } = useMutation({
    mutationFn: async (principal: Principal) => {
      await actor!.revokeUserAccess(principal);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-users"] });
      toast.success("Access revoked");
      setRevokeTarget(null);
    },
    onError: () => toast.error("Failed to revoke access"),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          All registered users and their access levels.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => refetch()}
          data-ocid="users.button"
        >
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table data-ocid="users.table">
            <TableHeader>
              <TableRow className="bg-tableHeader hover:bg-tableHeader">
                <TableHead className="pl-4">Name</TableHead>
                <TableHead>Principal</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead className="pr-4 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                USER_SKELETON_KEYS.map((k) => (
                  <TableRow key={k}>
                    <TableCell colSpan={5} className="py-3">
                      <Skeleton className="h-6 w-full" />
                    </TableCell>
                  </TableRow>
                ))
              ) : users.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-center py-10 text-muted-foreground"
                    data-ocid="users.empty_state"
                  >
                    No users registered yet.
                  </TableCell>
                </TableRow>
              ) : (
                users.map((entry, idx) => (
                  <TableRow
                    key={entry.principal.toString()}
                    data-ocid={`users.item.${idx + 1}`}
                  >
                    <TableCell className="pl-4 font-medium">
                      {entry.profile?.name || "\u2014"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {truncatePrincipal(entry.principal)}
                    </TableCell>
                    <TableCell>{roleBadge(entry.role)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {entityLabel(entry)}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <div className="flex gap-1.5 justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() =>
                            setEditState({ entry, role: entry.role })
                          }
                          data-ocid={`users.edit_button.${idx + 1}`}
                        >
                          Edit Role
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setRevokeTarget(entry)}
                          data-ocid={`users.delete_button.${idx + 1}`}
                        >
                          Revoke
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

      {/* Edit Role Dialog */}
      <Dialog open={!!editState} onOpenChange={(o) => !o && setEditState(null)}>
        <DialogContent data-ocid="users.dialog">
          <DialogHeader>
            <DialogTitle>Edit User Role</DialogTitle>
          </DialogHeader>
          {editState && (
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">User</Label>
                <p className="font-mono text-xs bg-muted rounded px-2 py-1.5 text-muted-foreground">
                  {editState.entry.principal.toString()}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label>System Role</Label>
                <Select
                  value={editState.role}
                  onValueChange={(v) =>
                    setEditState((s) => (s ? { ...s, role: v } : s))
                  }
                >
                  <SelectTrigger data-ocid="users.select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="admin">Admin (Agent)</SelectItem>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="guest">Guest</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditState(null)}
              data-ocid="users.cancel_button"
            >
              Cancel
            </Button>
            <Button
              onClick={() =>
                editState &&
                assignRole({
                  principal: editState.entry.principal,
                  role: editState.role,
                })
              }
              disabled={assigning}
              data-ocid="users.save_button"
            >
              {assigning ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Confirmation */}
      <AlertDialog
        open={!!revokeTarget}
        onOpenChange={(o) => !o && setRevokeTarget(null)}
      >
        <AlertDialogContent data-ocid="users.modal">
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke Access</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove all permissions for{" "}
              <span className="font-mono text-xs">
                {revokeTarget?.principal.toString()}
              </span>
              . They will be set to Guest role and lose all access. Are you
              sure?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => setRevokeTarget(null)}
              data-ocid="users.cancel_button"
            >
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90"
              onClick={() =>
                revokeTarget && revokeAccess(revokeTarget.principal)
              }
              disabled={revoking}
              data-ocid="users.confirm_button"
            >
              {revoking ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Revoke Access
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ─── Orders Tab ───────────────────────────────────────────────────────────────

function OrdersAdminTab() {
  const { actor } = useActor();
  const qc = useQueryClient();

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

  const { mutate: updateStatus } = useMutation({
    mutationFn: async ({
      orderId,
      status,
    }: {
      orderId: bigint;
      status: OrderStatus;
    }) => {
      await actor!.updateOrderStatus(orderId, status);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["all-orders"] });
      toast.success("Status updated");
    },
    onError: () => toast.error("Failed to update status"),
  });

  const sorted = [...orders].sort((a: Order, b: Order) =>
    Number(b.date - a.date),
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        All orders. Update status inline.
      </p>
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-2">
              {ORDER_SKELETON_KEYS.map((k) => (
                <Skeleton key={k} className="h-10 w-full" />
              ))}
            </div>
          ) : (
            <Table data-ocid="orders.table">
              <TableHeader>
                <TableRow className="bg-tableHeader hover:bg-tableHeader">
                  <TableHead className="pl-4">Order ID</TableHead>
                  <TableHead>Party</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="pr-4">Update Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center py-10 text-muted-foreground"
                      data-ocid="orders.empty_state"
                    >
                      No orders yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  sorted.map((order, idx) => (
                    <TableRow
                      key={order.id.toString()}
                      data-ocid={`orders.item.${idx + 1}`}
                    >
                      <TableCell className="pl-4 font-medium">
                        #{order.id.toString()}
                      </TableCell>
                      <TableCell>
                        {partyMap.get(order.partyId.toString()) ?? "\u2014"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(order.date)}
                      </TableCell>
                      <TableCell>{order.orderLines.length}</TableCell>
                      <TableCell>
                        <StatusBadge status={order.status} />
                      </TableCell>
                      <TableCell className="pr-4">
                        <Select
                          value={order.status as string}
                          onValueChange={(v) =>
                            updateStatus({
                              orderId: order.id,
                              status: v as OrderStatus,
                            })
                          }
                        >
                          <SelectTrigger
                            className="h-8 text-xs w-44"
                            data-ocid={`orders.select.${idx + 1}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {STATUS_OPTIONS.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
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

// ─── Settings Tab ─────────────────────────────────────────────────────────────

interface SettingsTabProps {
  onAppNameChange?: (name: string) => void;
}

function SettingsTab({ onAppNameChange }: SettingsTabProps) {
  const [nameInput, setNameInput] = useState(getAppName());
  const [saved, setSaved] = useState(false);

  function handleSave() {
    setAppName(nameInput);
    if (onAppNameChange) onAppNameChange(nameInput.trim() || getAppName());
    setSaved(true);
    toast.success("App name updated");
    setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="space-y-6 max-w-md">
      <p className="text-sm text-muted-foreground">
        Customize how this application appears. Changes are saved locally on
        this device.
      </p>
      <div className="space-y-2">
        <Label htmlFor="app-name-input">Application Name</Label>
        <div className="flex gap-2">
          <Input
            id="app-name-input"
            value={nameInput}
            onChange={(e) => {
              setNameInput(e.target.value);
              setSaved(false);
            }}
            placeholder="e.g. MYAGENT"
            className="flex-1"
            data-ocid="settings.app_name_input"
          />
          <Button
            onClick={handleSave}
            disabled={!nameInput.trim() || saved}
            data-ocid="settings.save_button"
          >
            {saved ? "Saved" : "Save"}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          This name appears in the sidebar, loading screen, and all PDF
          documents.
        </p>
      </div>
    </div>
  );
}

// ─── AdminPage ────────────────────────────────────────────────────────────────

interface AdminPageProps {
  onAppNameChange?: (name: string) => void;
}

export function AdminPage({ onAppNameChange }: AdminPageProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Admin Panel</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Manage users, master data, and order statuses.
        </p>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="mb-2" data-ocid="admin.tab">
          <TabsTrigger value="users" data-ocid="admin.users.tab">
            Users
          </TabsTrigger>
          <TabsTrigger value="parties" data-ocid="admin.parties.tab">
            Parties
          </TabsTrigger>
          <TabsTrigger value="suppliers" data-ocid="admin.suppliers.tab">
            Suppliers
          </TabsTrigger>
          <TabsTrigger value="items" data-ocid="admin.items.tab">
            Items
          </TabsTrigger>
          <TabsTrigger value="orders" data-ocid="admin.orders.tab">
            Orders
          </TabsTrigger>
          <TabsTrigger value="settings" data-ocid="admin.settings.tab">
            Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <UsersTab />
        </TabsContent>

        <TabsContent value="parties" className="mt-4">
          <PartiesPage />
        </TabsContent>

        <TabsContent value="suppliers" className="mt-4">
          <SuppliersPage />
        </TabsContent>

        <TabsContent value="items" className="mt-4">
          <ItemsPage />
        </TabsContent>

        <TabsContent value="orders" className="mt-4">
          <OrdersAdminTab />
        </TabsContent>

        <TabsContent value="settings" className="mt-4">
          <SettingsTab onAppNameChange={onAppNameChange} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
