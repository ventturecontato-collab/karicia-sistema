import { useState } from "react";
import { useCorporate } from "@/hooks/useCorporateAuth";
import { useExecutiveDashboard, type Period } from "@/hooks/useExecutiveDashboard";
import PeriodSelector from "@/components/executive/PeriodSelector";
import ExecutiveKPICards from "@/components/executive/ExecutiveKPICards";
import RevenueAreaChart from "@/components/executive/RevenueAreaChart";
import RevenueVsExpenseChart from "@/components/executive/RevenueVsExpenseChart";
import CategoryDonutCharts from "@/components/executive/CategoryDonutCharts";
import GoalProgressCard from "@/components/executive/GoalProgressCard";
import AppointmentStatusChart from "@/components/executive/AppointmentStatusChart";
import ClinicRankingTable from "@/components/executive/ClinicRankingTable";

const ExecutiveDashboard = () => {
  const [period, setPeriod] = useState<Period>("30d");
  const { corporateGroup } = useCorporate();
  const data = useExecutiveDashboard(period);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Dashboard Executivo
          </h1>
          <p className="text-sm text-muted-foreground">
            {corporateGroup?.name || "Visão consolidada"}
          </p>
        </div>
        <PeriodSelector value={period} onChange={setPeriod} />
      </div>

      {/* KPI Cards */}
      <ExecutiveKPICards
        revenue={data.revenue}
        expenses={data.expenses}
        netProfit={data.netProfit}
        profitMargin={data.profitMargin}
        avgTicket={data.avgTicket}
        revenueChange={data.revenueChange}
        newPatients={data.newPatients}
        newPatientGrowth={data.newPatientGrowth}
        totalAppointments={data.totalAppointments}
        cancellationRate={data.cancellationRate}
        conversionRate={data.conversionRate}
        isLoading={data.isLoading}
      />

      {/* Charts Row 1: Revenue trend + Revenue vs Expense */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RevenueAreaChart data={data.monthlyEvolution} isLoading={data.isLoading} />
        <RevenueVsExpenseChart data={data.monthlyEvolution} isLoading={data.isLoading} />
      </div>

      {/* Category Breakdowns */}
      <CategoryDonutCharts
        revenueByCategory={data.revenueByCategory}
        expenseByCategory={data.expenseByCategory}
        isLoading={data.isLoading}
      />

      {/* Goal Progress */}
      <GoalProgressCard goal={data.currentGoal} />

      {/* Appointments + Leads */}
      <AppointmentStatusChart
        appointmentsByStatus={data.appointmentsByStatus}
        leadsByStage={data.leadsByStage}
        isLoading={data.isLoading}
      />

      {/* Clinic Ranking */}
      <ClinicRankingTable clinics={data.clinicBreakdown} isLoading={data.isLoading} />
    </div>
  );
};

export default ExecutiveDashboard;
