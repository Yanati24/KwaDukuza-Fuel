import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useUserRole, AppRole } from "@/hooks/useUserRole";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import AttendantAuth from "./pages/AttendantAuth";
import AttendantFuelScan from "./pages/AttendantFuelScan";
import Dashboard from "./pages/Dashboard";
import FillFuel from "./pages/FillFuel";
import PublicFuelScan from "./pages/PublicFuelScan";
import Transactions from "./pages/Transactions";
import Vehicles from "./pages/Vehicles";
import Owners from "./pages/Owners";
import Settings from "./pages/Settings";
import BulkPurchases from "./pages/BulkPurchases";
import Reports from "./pages/Reports";
import Reconciliation from "./pages/Reconciliation";
import AnomalyDetection from "./pages/AnomalyDetection";
import ImportData from "./pages/ImportData";
import UserManagement from "./pages/UserManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  
  return <>{children}</>;
};

interface RoleProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: AppRole[];
  redirectTo?: string;
}

const RoleProtectedRoute = ({ children, allowedRoles, redirectTo }: RoleProtectedRouteProps) => {
  const { user, loading: authLoading } = useAuth();
  const { role, loading: roleLoading } = useUserRole();
  
  if (authLoading || roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // If user has no role or role not allowed, redirect to appropriate page
  if (!role || !allowedRoles.includes(role)) {
    // Redirect based on their role
    if (role === 'attendant') {
      return <Navigate to="/fill" replace />;
    } else if (role === 'owner') {
      return <Navigate to="/dashboard" replace />;
    }
    // Fallback to redirectTo or dashboard
    return <Navigate to={redirectTo || "/dashboard"} replace />;
  }
  
  return <>{children}</>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/attendant-auth" element={<AttendantAuth />} />
      <Route path="/attendant-fuel" element={<AttendantFuelScan />} />
      <Route path="/public-fuel" element={<PublicFuelScan />} />
      
      {/* Dashboard - Admin & Owner only */}
      <Route path="/dashboard" element={
        <RoleProtectedRoute allowedRoles={['admin', 'owner']}>
          <Dashboard />
        </RoleProtectedRoute>
      } />
      
      {/* Fill Fuel - Admin & Attendant only */}
      <Route path="/fill" element={
        <RoleProtectedRoute allowedRoles={['admin', 'attendant']}>
          <FillFuel />
        </RoleProtectedRoute>
      } />
      
      {/* Transactions - Admin & Owner only */}
      <Route path="/transactions" element={
        <RoleProtectedRoute allowedRoles={['admin', 'owner']}>
          <Transactions />
        </RoleProtectedRoute>
      } />
      
      {/* Vehicles - Admin & Owner only */}
      <Route path="/vehicles" element={
        <RoleProtectedRoute allowedRoles={['admin', 'owner']}>
          <Vehicles />
        </RoleProtectedRoute>
      } />
      
      {/* Admin only routes */}
      <Route path="/owners" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <Owners />
        </RoleProtectedRoute>
      } />
      <Route path="/settings" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <Settings />
        </RoleProtectedRoute>
      } />
      <Route path="/bulk-purchases" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <BulkPurchases />
        </RoleProtectedRoute>
      } />
      <Route path="/reports" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <Reports />
        </RoleProtectedRoute>
      } />
      <Route path="/reconciliation" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <Reconciliation />
        </RoleProtectedRoute>
      } />
      <Route path="/anomaly-detection" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <AnomalyDetection />
        </RoleProtectedRoute>
      } />
      <Route path="/import-data" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <ImportData />
        </RoleProtectedRoute>
      } />
      <Route path="/user-management" element={
        <RoleProtectedRoute allowedRoles={['admin']}>
          <UserManagement />
        </RoleProtectedRoute>
      } />
      
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <AuthProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
