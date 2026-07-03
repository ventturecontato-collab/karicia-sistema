import { Navigate } from "react-router-dom";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import { moduleKey } from "@/config/features";

/**
 * Bloqueia o acesso direto por URL a um módulo que o usuário não pode ver.
 * O preset é por papel (igual à navegação); só redireciona se houver override
 * desligando, ou se o papel realmente não dá acesso. Redireciona para a home.
 */
const FeatureGuard = ({ feature, children }: { feature: string; children: React.ReactNode }) => {
  const { canAccess } = useFeatureAccess();
  if (!canAccess(moduleKey(feature))) return <Navigate to="/" replace />;
  return <>{children}</>;
};

export default FeatureGuard;
