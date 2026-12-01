import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import Dashboard from "./pages/Dashboard";
import CreativeLibrary from "./pages/CreativeLibrary";
import Targets from "./pages/Targets";
import Mapping from "./pages/Mapping";
import ClusterResults from "./pages/ClusterResults";
import ScoringControlPanel from "./pages/ScoringControlPanel";
import ChecklistPresetsAdmin from "./pages/ChecklistPresetsAdmin";
import ActivityLogs from "./pages/ActivityLogs";
import UserManagement from "./pages/UserManagement";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/creative-library" element={<ProtectedRoute><CreativeLibrary /></ProtectedRoute>} />
            <Route path="/targets" element={<ProtectedRoute><Targets /></ProtectedRoute>} />
            <Route path="/mapping" element={<ProtectedRoute><Mapping /></ProtectedRoute>} />
            <Route path="/cluster-results" element={<ProtectedRoute><ClusterResults /></ProtectedRoute>} />
            <Route path="/scoring-control" element={<ProtectedRoute><ScoringControlPanel /></ProtectedRoute>} />
            <Route path="/checklist-presets" element={<ProtectedRoute><ChecklistPresetsAdmin /></ProtectedRoute>} />
            <Route path="/activity-logs" element={<ProtectedRoute><ActivityLogs /></ProtectedRoute>} />
            <Route path="/user-management" element={<ProtectedRoute><UserManagement /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
