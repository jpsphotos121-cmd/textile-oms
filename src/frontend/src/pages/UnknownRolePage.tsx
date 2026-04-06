export function UnknownRolePage() {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-center">
      <div className="text-lg font-semibold mb-2">Access Pending</div>
      <div className="text-muted-foreground text-sm max-w-sm">
        Your account has been created but no role has been assigned yet. Please
        contact the agent to get access to the system.
      </div>
    </div>
  );
}
