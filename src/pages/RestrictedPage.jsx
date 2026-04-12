import { useLocation } from "react-router-dom";
import { RestrictedView } from "../components/RestrictedView";

export function RestrictedPage() {
  const location = useLocation();
  const state = location.state ?? {};

  return (
    <RestrictedView
      title={state.title ?? "Restricted feature"}
      description={
        state.description ??
        "You do not have access to this area."
      }
    />
  );
}
