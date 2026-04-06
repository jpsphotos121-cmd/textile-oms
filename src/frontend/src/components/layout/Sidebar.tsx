import { Button } from "@/components/ui/button";
import {
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PlusCircle,
  Send,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  X,
} from "lucide-react";
import { useState } from "react";
import type { AppPage, AppRole } from "../../App";
import type { UserProfile } from "../../backend.d";
import { useInternetIdentity } from "../../hooks/useInternetIdentity";
import { getAppName } from "../../lib/appName";

interface NavItem {
  label: string;
  page: AppPage;
  icon: React.ReactNode;
}

const ADMIN_NAV: NavItem[] = [
  {
    label: "Dashboard",
    page: "dashboard",
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    label: "New Order",
    page: "new-order",
    icon: <PlusCircle className="h-4 w-4" />,
  },
  {
    label: "Orders",
    page: "orders",
    icon: <ClipboardList className="h-4 w-4" />,
  },
  { label: "Parties", page: "parties", icon: <Users className="h-4 w-4" /> },
  {
    label: "Suppliers",
    page: "suppliers",
    icon: <Truck className="h-4 w-4" />,
  },
  { label: "Items", page: "items", icon: <Package className="h-4 w-4" /> },
  { label: "Admin", page: "admin", icon: <Settings className="h-4 w-4" /> },
];

const PARTY_NAV: NavItem[] = [
  {
    label: "My Orders",
    page: "my-orders",
    icon: <ShoppingCart className="h-4 w-4" />,
  },
];

const SUPPLIER_NAV: NavItem[] = [
  {
    label: "My Dispatches",
    page: "my-dispatches",
    icon: <Send className="h-4 w-4" />,
  },
];

interface SidebarProps {
  role: AppRole;
  page: AppPage;
  navigate: (p: AppPage) => void;
  userProfile: UserProfile | null;
  appName?: string;
}

export function Sidebar({
  role,
  page,
  navigate,
  userProfile,
  appName,
}: SidebarProps) {
  const { clear } = useInternetIdentity();
  const [mobileOpen, setMobileOpen] = useState(false);
  const displayName = appName || getAppName();

  const navItems =
    role === "admin"
      ? ADMIN_NAV
      : role === "party"
        ? PARTY_NAV
        : role === "supplier"
          ? SUPPLIER_NAV
          : [];

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-sidebar-border">
        <div className="font-display text-xl font-bold text-primary tracking-wide">
          {displayName}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5">
          Textile Order Management
        </div>
      </div>

      {userProfile && (
        <div className="px-4 py-3 border-b border-sidebar-border">
          <div className="text-xs text-muted-foreground">Logged in as</div>
          <div className="text-sm font-medium truncate">{userProfile.name}</div>
          <div className="text-xs text-muted-foreground capitalize">{role}</div>
        </div>
      )}

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => (
          <button
            type="button"
            key={item.page}
            onClick={() => {
              navigate(item.page);
              setMobileOpen(false);
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              page === item.page
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-muted"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      <div className="p-3 border-t border-sidebar-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={clear}
          className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        type="button"
        className="md:hidden fixed top-4 left-4 z-50 bg-card border border-border rounded-lg p-2 shadow-sm"
        onClick={() => setMobileOpen(!mobileOpen)}
        onKeyDown={(e) => e.key === "Enter" && setMobileOpen((v) => !v)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/40"
          role="button"
          tabIndex={0}
          onClick={() => setMobileOpen(false)}
          onKeyDown={(e) => e.key === "Enter" && setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <div
        className={`md:hidden fixed top-0 left-0 h-full w-64 z-40 bg-sidebar border-r border-sidebar-border transition-transform duration-200 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <SidebarContent />
      </div>

      {/* Desktop sidebar */}
      <div className="hidden md:flex flex-col w-60 shrink-0 bg-sidebar border-r border-sidebar-border h-screen sticky top-0">
        <SidebarContent />
      </div>
    </>
  );
}
