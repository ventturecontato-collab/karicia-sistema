import { useEffect } from "react";
import { useClinicPreferences } from "@/hooks/useClinicPreferences";
import { setActiveCurrency } from "@/utils/formatters";

/**
 * Aplica a moeda preferida da clínica globalmente assim que carrega, para que
 * formatCurrency() use a moeda certa em todo o app. Sem render — só efeito.
 */
const CurrencySync = () => {
  const { data: preferences } = useClinicPreferences();
  useEffect(() => {
    if (preferences?.currency) setActiveCurrency(preferences.currency);
  }, [preferences?.currency]);
  return null;
};

export default CurrencySync;
