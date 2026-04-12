import { Navigate } from "react-router-dom";

export function RoleGuard({ allowed, userRole, children, fallback = "/restricted" }) {
  if (!allowed.includes(userRole)) {
    return <Navigate to={fallback} replace />;
  }

  return children;
}
