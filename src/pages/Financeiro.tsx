import { useState, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useFinancial, type FinancialFilters } from "@/hooks/useFinancial";
import { useFinanceiroDialogs } from "@/hooks/useFinanceiroDialogs";
import FinanceiroDashboard from "@/components/financeiro/FinanceiroDashboard";
import FinanceiroLancamentos from "@/components/financeiro/FinanceiroLancamentos";
import FinanceiroContasPagar from "@/components/financeiro/FinanceiroContasPagar";
import FinanceiroMetas from "@/components/financeiro/FinanceiroMetas";
import TransactionFormDialog from "@/components/financeiro/TransactionFormDialog";
import GoalFormDialog from "@/components/financeiro/GoalFormDialog";
import MarkAsPaidDialog from "@/components/financeiro/MarkAsPaidDialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { DollarSign, Plus, Settings, Bell, Download } from "lucide-react";
import CategoryManager from "@/components/financeiro/CategoryManager";
import PaymentAlertSettings from "@/components/financeiro/PaymentAlertSettings";
import ExportReportDialog from "@/components/financeiro/ExportReportDialog";
import BankReconciliationTab from "@/components/financeiro/BankReconciliationTab";
import FinanceiroFluxoCaixa from "@/components/financeiro/FinanceiroFluxoCaixa";
import FinanceiroRelCategorias from "@/components/financeiro/FinanceiroRelCategorias";
import FinanceiroContas from "@/components/financeiro/FinanceiroContas";
import MetodosPagamentoTab from "@/components/financeiro/MetodosPagamentoTab";
import { startOfMonth, endOfMonth, subDays, subMonths, startOfYear, endOfYear, format } from "date-fns";

const PERIOD_OPTIONS = [
  { value: "this_month", label: "Este mês" },
  { value: "last_month", label: "Mês passado" },
  { value: "last_7", label: "Últimos 7 dias" },
  { value: "last_30", label: "Últimos 30 dias" },
  { value: "last_3m", label: "Últimos 3 meses" },
  { value: "last_6m", label: "Últimos 6 meses" },
  { value: "this_year", label: "Este ano" },
];

function getPeriodDates(period: string): { dateFrom: string; dateTo: string } {
  const now = new Date();
  switch (period) {
    case "last_7": return { dateFrom: format(subDays(now, 7), "yyyy-MM-dd"), dateTo: format(now, "yyyy-MM-dd") };
    case "last_30": return { dateFrom: format(subDays(now, 30), "yyyy-MM-dd"), dateTo: format(now, "yyyy-MM-dd") };
    case "last_month": {
      const d = subMonths(now, 1);
      return { dateFrom: format(startOfMonth(d), "yyyy-MM-dd"), dateTo: format(endOfMonth(d), "yyyy-MM-dd") };
    }
    case "last_3m": return { dateFrom: format(subMonths(now, 3), "yyyy-MM-dd"), dateTo: format(now, "yyyy-MM-dd") };
    case "last_6m": return { dateFrom: format(subMonths(now, 6), "yyyy-MM-dd"), dateTo: format(now, "yyyy-MM-dd") };
    case "this_year": return { dateFrom: format(startOfYear(now), "yyyy-MM-dd"), dateTo: format(endOfYear(now), "yyyy-MM-dd") };
    default: return { dateFrom: format(startOfMonth(now), "yyyy-MM-dd"), dateTo: format(endOfMonth(now), "yyyy-MM-dd") };
  }
}

export default function Financeiro() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") ?? "dashboard";
  const setActiveTab = (v: string) =>
    setSearchParams((prev) => {
      prev.set("tab", v);
      return prev;
    }, { replace: true });
  const [period, setPeriod] = useState("this_month");
  const [filters, setFilters] = useState<FinancialFilters>(() => ({ ...getPeriodDates("this_month"), page: 0, pageSize: 20 }));

  const financial = useFinancial(filters, {
    transactions: ["dashboard", "lancamentos"].includes(activeTab),
    metrics: ["dashboard", "metas"].includes(activeTab),
    evolution: ["dashboard", "metas"].includes(activeTab),
    categories: activeTab === "dashboard",
    // fluxo/categorias/financeiras usam queries próprias (hooks dedicados)
    pending: ["dashboard", "contas", "receber"].includes(activeTab),
    goals: ["dashboard", "metas"].includes(activeTab),
  });

  // Dialog state & handlers (extracted)
  const d = useFinanceiroDialogs(financial);

  const handlePeriodChange = (val: string) => {
    setPeriod(val);
    const dates = getPeriodDates(val);
    setFilters((prev) => ({ ...prev, ...dates, page: 0 }));
  };

  const handleFiltersChange = useCallback((partial: Partial<FinancialFilters>) => {
    setFilters((prev) => ({ ...prev, ...partial }));
  }, []);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <DollarSign className="h-6 w-6 text-primary" /> Financeiro
          </h1>
          <p className="text-sm text-muted-foreground">Gestão financeira da clínica</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={period} onValueChange={handlePeriodChange}>
            <SelectTrigger className="w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PERIOD_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" size="icon" onClick={() => d.setExportDialogOpen(true)} title="Exportar Relatório">
            <Download className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => d.setAlertSettingsOpen(true)} title="Configurações de Alertas">
            <Bell className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => d.setCategoryManagerOpen(true)} title="Gerenciar Categorias">
            <Settings className="h-4 w-4" />
          </Button>
          <Button onClick={() => { d.setEditingTx(null); d.setTxDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Novo Lançamento
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsContent value="dashboard" className="mt-4">
          <FinanceiroDashboard
            metrics={financial.metrics}
            monthlyEvolution={financial.monthlyEvolution}
            categoryBreakdown={financial.categoryBreakdown}
            currentGoal={financial.goals.find((g) => {
              try {
                const now = new Date();
                return now >= new Date(g.period_start) && now <= new Date(g.period_end);
              } catch { return false; }
            })}
            pendingTransactions={financial.pendingTransactions}
            recentTransactions={financial.transactions}
            onViewAllTransactions={() => setActiveTab("lancamentos")}
            onViewPending={() => setActiveTab("contas")}
            dateFrom={filters.dateFrom}
            dateTo={filters.dateTo}
          />
        </TabsContent>

        <TabsContent value="lancamentos" className="mt-4">
          <FinanceiroLancamentos
            transactions={financial.transactions}
            totalCount={financial.transactionCount}
            filters={filters}
            onFiltersChange={handleFiltersChange}
            onEdit={(tx) => { d.setEditingTx(tx); d.setTxDialogOpen(true); }}
            onDelete={d.setDeleteTxId}
            onMarkPaid={d.setMarkPaidTx}
            onNewTransaction={() => { d.setEditingTx(null); d.setTxDialogOpen(true); }}
            onExport={() => d.setExportDialogOpen(true)}
            loading={financial.transactionsLoading}
          />
        </TabsContent>

        <TabsContent value="receber" className="mt-4">
          <FinanceiroContasPagar
            tipo="receita"
            transactions={financial.pendingTransactions}
            onMarkPaid={d.setMarkPaidTx}
            onEdit={(tx) => { d.setEditingTx(tx); d.setTxDialogOpen(true); }}
          />
        </TabsContent>

        <TabsContent value="contas" className="mt-4">
          <FinanceiroContasPagar
            tipo="despesa"
            transactions={financial.pendingTransactions}
            onMarkPaid={d.setMarkPaidTx}
            onEdit={(tx) => { d.setEditingTx(tx); d.setTxDialogOpen(true); }}
          />
        </TabsContent>

        <TabsContent value="fluxo" className="mt-4">
          <FinanceiroFluxoCaixa />
        </TabsContent>

        <TabsContent value="categorias" className="mt-4">
          <FinanceiroRelCategorias />
        </TabsContent>

        <TabsContent value="financeiras" className="mt-4">
          <FinanceiroContas />
        </TabsContent>

        <TabsContent value="metodos" className="mt-4">
          <MetodosPagamentoTab />
        </TabsContent>

        <TabsContent value="metas" className="mt-4">
          <FinanceiroMetas
            goals={financial.goals}
            currentRevenue={financial.metrics?.totalEntries || 0}
            monthlyEvolution={financial.monthlyEvolution}
            onNewGoal={() => { d.setEditingGoal(null); d.setGoalDialogOpen(true); }}
            onEditGoal={(g) => { d.setEditingGoal(g); d.setGoalDialogOpen(true); }}
            onDeleteGoal={d.setDeleteGoalId}
          />
        </TabsContent>

        <TabsContent value="conciliacao" className="mt-4">
          <BankReconciliationTab />
        </TabsContent>
      </Tabs>

      {/* Dialogs */}
      <TransactionFormDialog
        open={d.txDialogOpen}
        onOpenChange={(v) => { d.setTxDialogOpen(v); if (!v) d.setEditingTx(null); }}
        onSubmit={d.txSubmitHandler}
        loading={d.isTxSubmitting}
        editData={d.editingTx}
      />

      <GoalFormDialog
        open={d.goalDialogOpen}
        onOpenChange={(v) => { d.setGoalDialogOpen(v); if (!v) d.setEditingGoal(null); }}
        onSubmit={d.handleCreateGoal}
        loading={d.isGoalSubmitting}
        editData={d.editingGoal}
      />

      <MarkAsPaidDialog
        open={!!d.markPaidTx}
        onOpenChange={(v) => { if (!v) d.setMarkPaidTx(null); }}
        transaction={d.markPaidTx}
        onConfirm={d.handleMarkPaid}
        loading={d.isTxSubmitting}
      />

      {/* Delete Transaction Confirm */}
      <AlertDialog open={!!d.deleteTxId} onOpenChange={(v) => { if (!v) d.setDeleteTxId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Lançamento</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza? Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={d.handleDeleteTx} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Goal Confirm */}
      <AlertDialog open={!!d.deleteGoalId} onOpenChange={(v) => { if (!v) d.setDeleteGoalId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Meta</AlertDialogTitle>
            <AlertDialogDescription>Tem certeza que deseja excluir esta meta?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={d.handleDeleteGoal} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Excluir</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CategoryManager open={d.categoryManagerOpen} onOpenChange={d.setCategoryManagerOpen} />
      <PaymentAlertSettings open={d.alertSettingsOpen} onOpenChange={d.setAlertSettingsOpen} />
      <ExportReportDialog
        open={d.exportDialogOpen}
        onOpenChange={d.setExportDialogOpen}
        filters={filters}
        metrics={financial.metrics}
        categoryBreakdown={financial.categoryBreakdown}
      />
    </div>
  );
}
