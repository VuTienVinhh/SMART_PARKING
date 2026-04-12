import { FeeRulesCard } from "../components/FeeRulesCard";
import { PageHeader } from "../components/PageHeader";
import { useAppData } from "../context/AppStore";

export function FeeRulesPage() {
  const { feeRules } = useAppData();

  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Fee Rules" title="Fee rules" />
      <FeeRulesCard feeRules={feeRules} />
    </div>
  );
}
