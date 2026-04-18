import { Navigate, Route, Routes } from "react-router-dom";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { RoleGuard } from "./components/RoleGuard";
import { useAuth } from "./context/AuthContext";
import { AppShell } from "./layouts/AppShell";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AuditLogPage } from "./pages/AuditLogPage";
import { BKPayDemoPage } from "./pages/BKPayDemoPage";
import { CampusMapPage } from "./pages/CampusMapPage";
import { DashboardPage } from "./pages/DashboardPage";
import { EntryControlPage } from "./pages/EntryControlPage";
import { ExitControlPage } from "./pages/ExitControlPage";
import { FeeRulesPage } from "./pages/FeeRulesPage";
import { GateExceptionsPage } from "./pages/GateExceptionsPage";
import { GuestExitPage } from "./pages/GuestExitPage";
import { GuestPaymentPage } from "./pages/GuestPaymentPage";
import { GuestTicketPage } from "./pages/GuestTicketPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { ParkingHistoryPage } from "./pages/ParkingHistoryPage";
import { ParkingLotDetailPage } from "./pages/ParkingLotDetailPage";
import { RevenueReportsPage } from "./pages/RevenueReportsPage";
import { RestrictedPage } from "./pages/RestrictedPage";
import { SensorIssuesPage } from "./pages/SensorIssuesPage";
import { TechnicalIssuesPage } from "./pages/TechnicalIssuesPage";
import { TicketStatusPage } from "./pages/TicketStatusPage";
import { UserRolesPage } from "./pages/UserRolesPage";
import { UserSyncPage } from "./pages/UserSyncPage";

function AdminRoute({ children }) {
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowed={["admin"]} userRole={currentUser?.role}>
      {children}
    </RoleGuard>
  );
}

function MemberRoute({ children }) {
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowed={["student", "staff", "admin"]} userRole={currentUser?.role}>
      {children}
    </RoleGuard>
  );
}

function GuestRoute({ children }) {
  const { currentUser } = useAuth();

  return (
    <RoleGuard allowed={["guest", "admin"]} userRole={currentUser?.role}>
      {children}
    </RoleGuard>
  );
}

export default function App() {
  const { currentUser, isAuthenticated } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={
          isAuthenticated ? (
            <Navigate to={currentUser?.role === "admin" ? "/admin" : currentUser?.role === "guest" ? "/ticket-status" : "/dashboard"} replace />
          ) : (
            <LandingPage />
          )
        }
      />
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<MemberRoute><DashboardPage /></MemberRoute>} />
        <Route path="/live-status" element={<AdminRoute><DashboardPage /></AdminRoute>} />
        <Route path="/map" element={<MemberRoute><CampusMapPage /></MemberRoute>} />
        <Route path="/lots/:lotId" element={<MemberRoute><ParkingLotDetailPage /></MemberRoute>} />
        <Route path="/payments" element={<MemberRoute><BKPayDemoPage /></MemberRoute>} />
        <Route path="/fee-rules" element={<FeeRulesPage />} />
        <Route path="/history" element={<MemberRoute><ParkingHistoryPage /></MemberRoute>} />
        <Route path="/notifications" element={<MemberRoute><NotificationsPage /></MemberRoute>} />
        <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
        <Route path="/entry-control" element={<MemberRoute><EntryControlPage /></MemberRoute>} />
        <Route path="/exit-control" element={<MemberRoute><ExitControlPage /></MemberRoute>} />
        <Route path="/guest-ticket" element={<GuestRoute><GuestTicketPage /></GuestRoute>} />
        <Route path="/guest-entry" element={<GuestRoute><GuestTicketPage /></GuestRoute>} />
        <Route path="/guest-exit" element={<GuestRoute><GuestExitPage /></GuestRoute>} />
        <Route path="/guest-payment" element={<GuestRoute><GuestPaymentPage /></GuestRoute>} />
        <Route path="/ticket-status" element={<GuestRoute><TicketStatusPage /></GuestRoute>} />
        <Route path="/technical-issues" element={<AdminRoute><TechnicalIssuesPage /></AdminRoute>} />
        <Route path="/sensor-issues" element={<AdminRoute><SensorIssuesPage /></AdminRoute>} />
        <Route path="/gate-exceptions" element={<AdminRoute><GateExceptionsPage /></AdminRoute>} />
        <Route path="/audit-log" element={<AdminRoute><AuditLogPage /></AdminRoute>} />
        <Route path="/user-sync" element={<AdminRoute><UserSyncPage /></AdminRoute>} />
        <Route path="/user-roles" element={<AdminRoute><UserRolesPage /></AdminRoute>} />
        <Route path="/revenue-reports" element={<AdminRoute><RevenueReportsPage /></AdminRoute>} />
        <Route path="/restricted" element={<RestrictedPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
