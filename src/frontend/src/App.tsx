import { Toaster } from "@/components/ui/sonner";
import { useEffect, useState } from "react";
import type { UserProfile } from "./backend.d";
import { AppShell } from "./components/layout/AppShell";
import { useActor } from "./hooks/useActor";
import { useInternetIdentity } from "./hooks/useInternetIdentity";
import { getAppName } from "./lib/appName";
import { LoginPage } from "./pages/LoginPage";

export type AppPage =
  | "dashboard"
  | "new-order"
  | "orders"
  | "order-detail"
  | "parties"
  | "suppliers"
  | "items"
  | "admin"
  | "my-orders"
  | "my-dispatches"
  | "party-detail"
  | "supplier-detail";

export type AppRole = "admin" | "party" | "supplier" | "unknown";

export default function App() {
  const { identity, isInitializing } = useInternetIdentity();
  const { actor } = useActor();
  const [page, setPage] = useState<AppPage>("dashboard");
  const [pageParam, setPageParam] = useState<bigint | null>(null);
  const [role, setRole] = useState<AppRole>("unknown");
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [roleLoading, setRoleLoading] = useState(false);
  const [appName, setAppName] = useState(getAppName());

  useEffect(() => {
    if (!actor || !identity) return;
    setRoleLoading(true);

    // Step 1: Register/initialize the caller (first caller becomes admin automatically)
    actor
      ._initializeAccessControlWithSecret("")
      .then(() => actor.isCallerAdmin())
      .then((isAdmin) => {
        if (isAdmin) {
          setRole("admin");
          setRoleLoading(false);
        } else {
          // Not admin -- check if they have a party/supplier profile
          return actor.getCallerUserProfile().then((profile) => {
            if (profile && profile.entityType.__kind__ === "party") {
              setRole("party");
              setUserProfile(profile);
              setPage("my-orders");
            } else if (profile && profile.entityType.__kind__ === "supplier") {
              setRole("supplier");
              setUserProfile(profile);
              setPage("my-dispatches");
            } else {
              // Registered as a plain user but no role profile assigned yet
              setRole("unknown");
            }
            setRoleLoading(false);
          });
        }
      })
      .catch((err) => {
        console.error("Auth error:", err);
        setRoleLoading(false);
      });
  }, [actor, identity]);

  const navigate = (p: AppPage, param?: bigint) => {
    setPage(p);
    setPageParam(param ?? null);
  };

  if (isInitializing || roleLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="font-display text-2xl font-bold text-primary mb-2">
            {appName}
          </div>
          <div className="text-muted-foreground text-sm">Loading...</div>
        </div>
      </div>
    );
  }

  if (!identity) {
    return (
      <>
        <LoginPage />
        <Toaster />
      </>
    );
  }

  return (
    <>
      <AppShell
        role={role}
        page={page}
        pageParam={pageParam}
        navigate={navigate}
        userProfile={userProfile}
        appName={appName}
        onAppNameChange={setAppName}
      />
      <Toaster />
    </>
  );
}
