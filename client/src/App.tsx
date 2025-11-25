import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { SystemHealthIndicator } from "@/components/system-health";
import { useQuery } from "@tanstack/react-query";
import type { SystemHealth, SessionUser } from "@shared/schema";
import Dashboard from "@/pages/dashboard";
import Leads from "@/pages/leads";
import Brokers from "@/pages/brokers";
import Scripts from "@/pages/scripts";
import Calls from "@/pages/calls";
import Reports from "@/pages/reports";
import Login from "@/pages/login";
import NotFound from "@/pages/not-found";
import { useEffect, useState } from "react";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/leads" component={Leads} />
      <Route path="/brokers" component={Brokers} />
      <Route path="/scripts" component={Scripts} />
      <Route path="/calls" component={Calls} />
      <Route path="/reports" component={Reports} />
      <Route path="/login" component={Login} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppContent() {
  const { data: health } = useQuery<SystemHealth>({
    queryKey: ["/api/system/health"],
    refetchInterval: 30000,
  });

  const { data: user } = useQuery<SessionUser>({
    queryKey: ["/api/auth/me"],
  });

  const defaultHealth: SystemHealth = {
    ghl: false,
    n8n: false,
    vapi: false,
    localDb: true,
    lastUpdate: new Date(),
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { 
      method: "POST",
      credentials: "include",
    });
    window.location.href = "/login";
  };

  return (
    <div className="flex h-screen w-full">
      <AppSidebar />
      <div className="flex flex-col flex-1 overflow-hidden">
        <header className="flex items-center justify-between p-4 border-b border-border bg-background">
          <div className="flex items-center gap-4">
            <SidebarTrigger data-testid="button-sidebar-toggle" />
            {health && <SystemHealthIndicator health={health} />}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-xs text-muted-foreground text-right">
              {user && <p>{user.name} ({user.role})</p>}
              <div data-testid="last-update">
                {new Date().toLocaleDateString("es-MX", {
                  day: "numeric",
                  month: "long",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-3 py-1 text-xs bg-destructive text-destructive-foreground rounded hover-elevate"
              data-testid="button-logout"
            >
              Logout
            </button>
          </div>
        </header>
        <main className="flex-1 overflow-auto bg-background">
          <Router />
        </main>
      </div>
    </div>
  );
}

function ProtectedRouter() {
  const [location, setLocation] = useLocation();
  const { data: user, isLoading } = useQuery<SessionUser | null>({
    queryKey: ["/api/auth/me"],
    retry: false,
  });

  // Si está en la página de login, mostrar solo login
  if (location === "/login") {
    return <Login />;
  }

  // Mientras carga, mostrar login
  if (isLoading) {
    return <Login />;
  }

  // Si no hay usuario, redirigir a login
  if (!user) {
    if (location !== "/login") {
      setLocation("/login");
    }
    return <Login />;
  }

  // Si hay usuario, mostrar dashboard
  return <AppContent />;
}

function App() {
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <SidebarProvider style={sidebarStyle as React.CSSProperties}>
          <ProtectedRouter />
        </SidebarProvider>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
