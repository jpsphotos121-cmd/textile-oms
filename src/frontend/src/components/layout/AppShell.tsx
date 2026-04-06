import type { AppPage, AppRole } from "../../App";
import type { UserProfile } from "../../backend.d";
import { AdminPage } from "../../pages/AdminPage";
import { DashboardPage } from "../../pages/DashboardPage";
import { ItemsPage } from "../../pages/ItemsPage";
import { NewOrderPage } from "../../pages/NewOrderPage";
import { OrderDetailPage } from "../../pages/OrderDetailPage";
import { OrdersPage } from "../../pages/OrdersPage";
import { PartiesPage } from "../../pages/PartiesPage";
import { PartyDetailPage } from "../../pages/PartyDetailPage";
import { PartyViewPage } from "../../pages/PartyViewPage";
import { SupplierDetailPage } from "../../pages/SupplierDetailPage";
import { SupplierViewPage } from "../../pages/SupplierViewPage";
import { SuppliersPage } from "../../pages/SuppliersPage";
import { UnknownRolePage } from "../../pages/UnknownRolePage";
import { Sidebar } from "./Sidebar";

interface AppShellProps {
  role: AppRole;
  page: AppPage;
  pageParam: bigint | null;
  navigate: (p: AppPage, param?: bigint) => void;
  userProfile: UserProfile | null;
  appName?: string;
  onAppNameChange?: (name: string) => void;
}

export function AppShell({
  role,
  page,
  pageParam,
  navigate,
  userProfile,
  appName,
  onAppNameChange,
}: AppShellProps) {
  const renderPage = () => {
    if (role === "unknown") return <UnknownRolePage />;

    switch (page) {
      case "dashboard":
        return <DashboardPage navigate={navigate} />;
      case "new-order":
        return <NewOrderPage navigate={navigate} />;
      case "orders":
        return <OrdersPage navigate={navigate} />;
      case "order-detail":
        return <OrderDetailPage orderId={pageParam} navigate={navigate} />;
      case "parties":
        return <PartiesPage />;
      case "suppliers":
        return <SuppliersPage />;
      case "items":
        return <ItemsPage />;
      case "admin":
        return <AdminPage onAppNameChange={onAppNameChange} />;
      case "my-orders":
        return <PartyViewPage userProfile={userProfile} />;
      case "my-dispatches":
        return <SupplierViewPage userProfile={userProfile} />;
      case "party-detail":
        return <PartyDetailPage partyId={pageParam!} navigate={navigate} />;
      case "supplier-detail":
        return (
          <SupplierDetailPage supplierId={pageParam!} navigate={navigate} />
        );
      default:
        return <DashboardPage navigate={navigate} />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar
        role={role}
        page={page}
        navigate={navigate}
        userProfile={userProfile}
        appName={appName}
      />
      <main className="flex-1 overflow-auto">
        <div className="p-6 md:p-8">{renderPage()}</div>
      </main>
    </div>
  );
}
