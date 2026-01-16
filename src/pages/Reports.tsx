import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  BarChart3, 
  Calendar,
  Download,
  TrendingUp,
  Fuel,
  Users,
  AlertTriangle,
  FileText,
  Car
} from 'lucide-react';
import { format, startOfWeek, startOfMonth, endOfWeek, endOfMonth, subMonths } from 'date-fns';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ReportData {
  period: string;
  total_litres: number;
  total_amount: number;
  total_rebate: number;
  transaction_count: number;
}

interface OwnerReport {
  owner_id: string;
  owner_name: string;
  vehicle_count: number;
  total_litres: number;
  total_rebate: number;
  vehicles: {
    registration: string;
    litres: number;
    rebate: number;
  }[];
}

interface VehicleReport {
  vehicle_id: string;
  registration_number: string;
  owner_name: string;
  total_litres: number;
  total_amount: number;
  total_rebate: number;
  transaction_count: number;
}

const Reports = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));
  const [dailyData, setDailyData] = useState<ReportData[]>([]);
  const [weeklyData, setWeeklyData] = useState<ReportData[]>([]);
  const [monthlyData, setMonthlyData] = useState<ReportData[]>([]);
  const [ownerReports, setOwnerReports] = useState<OwnerReport[]>([]);
  const [vehicleReports, setVehicleReports] = useState<VehicleReport[]>([]);
  const [totals, setTotals] = useState({
    litres: 0,
    amount: 0,
    rebate: 0,
    transactions: 0
  });

  useEffect(() => {
    fetchReportData();
  }, [selectedPeriod, selectedMonth]);

  const fetchReportData = async () => {
    setLoading(true);
    
    const startDate = selectedPeriod === 'month' 
      ? startOfMonth(new Date(selectedMonth + '-01'))
      : subMonths(new Date(), 6);
    
    const endDate = selectedPeriod === 'month'
      ? endOfMonth(new Date(selectedMonth + '-01'))
      : new Date();

    // Fetch transactions for the period
    const { data: transactions, error } = await supabase
      .from('fuel_transactions')
      .select(`
        *,
        vehicles (
          registration_number,
          owner_id,
          taxi_owners (owner_name)
        )
      `)
      .gte('transaction_date', startDate.toISOString())
      .lte('transaction_date', endDate.toISOString())
      .order('transaction_date', { ascending: true });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch report data",
        variant: "destructive",
      });
      setLoading(false);
      return;
    }

    // Process daily aggregations
    const dailyMap: Record<string, ReportData> = {};
    const weeklyMap: Record<string, ReportData> = {};
    const monthlyMap: Record<string, ReportData> = {};
    const ownerMap: Record<string, OwnerReport> = {};
    const vehicleMap: Record<string, VehicleReport> = {};

    let totalLitres = 0;
    let totalAmount = 0;
    let totalRebate = 0;

    for (const t of transactions || []) {
      const date = new Date(t.transaction_date);
      const dayKey = format(date, 'yyyy-MM-dd');
      const weekKey = format(startOfWeek(date), 'yyyy-MM-dd');
      const monthKey = format(date, 'yyyy-MM');

      const litres = Number(t.litres);
      const amount = Number(t.total_amount);
      const rebate = Number(t.rebate_amount);

      totalLitres += litres;
      totalAmount += amount;
      totalRebate += rebate;

      // Daily
      if (!dailyMap[dayKey]) {
        dailyMap[dayKey] = { period: dayKey, total_litres: 0, total_amount: 0, total_rebate: 0, transaction_count: 0 };
      }
      dailyMap[dayKey].total_litres += litres;
      dailyMap[dayKey].total_amount += amount;
      dailyMap[dayKey].total_rebate += rebate;
      dailyMap[dayKey].transaction_count += 1;

      // Weekly
      if (!weeklyMap[weekKey]) {
        weeklyMap[weekKey] = { period: weekKey, total_litres: 0, total_amount: 0, total_rebate: 0, transaction_count: 0 };
      }
      weeklyMap[weekKey].total_litres += litres;
      weeklyMap[weekKey].total_amount += amount;
      weeklyMap[weekKey].total_rebate += rebate;
      weeklyMap[weekKey].transaction_count += 1;

      // Monthly
      if (!monthlyMap[monthKey]) {
        monthlyMap[monthKey] = { period: monthKey, total_litres: 0, total_amount: 0, total_rebate: 0, transaction_count: 0 };
      }
      monthlyMap[monthKey].total_litres += litres;
      monthlyMap[monthKey].total_amount += amount;
      monthlyMap[monthKey].total_rebate += rebate;
      monthlyMap[monthKey].transaction_count += 1;

      // Owner aggregation
      const ownerId = t.vehicles?.owner_id;
      const ownerName = t.vehicles?.taxi_owners?.owner_name || 'Unknown';
      const regNum = t.vehicles?.registration_number || 'Unknown';
      const vehicleId = t.vehicle_id;

      // Vehicle aggregation
      if (vehicleId) {
        if (!vehicleMap[vehicleId]) {
          vehicleMap[vehicleId] = {
            vehicle_id: vehicleId,
            registration_number: regNum,
            owner_name: ownerName,
            total_litres: 0,
            total_amount: 0,
            total_rebate: 0,
            transaction_count: 0
          };
        }
        vehicleMap[vehicleId].total_litres += litres;
        vehicleMap[vehicleId].total_amount += amount;
        vehicleMap[vehicleId].total_rebate += rebate;
        vehicleMap[vehicleId].transaction_count += 1;
      }

      if (ownerId) {
        if (!ownerMap[ownerId]) {
          ownerMap[ownerId] = {
            owner_id: ownerId,
            owner_name: ownerName,
            vehicle_count: 0,
            total_litres: 0,
            total_rebate: 0,
            vehicles: []
          };
        }
        ownerMap[ownerId].total_litres += litres;
        ownerMap[ownerId].total_rebate += rebate;

        const vehicleEntry = ownerMap[ownerId].vehicles.find(v => v.registration === regNum);
        if (vehicleEntry) {
          vehicleEntry.litres += litres;
          vehicleEntry.rebate += rebate;
        } else {
          ownerMap[ownerId].vehicles.push({ registration: regNum, litres, rebate });
        }
      }
    }

    // Update vehicle counts
    for (const owner of Object.values(ownerMap)) {
      owner.vehicle_count = owner.vehicles.length;
    }

    setDailyData(Object.values(dailyMap).sort((a, b) => a.period.localeCompare(b.period)));
    setWeeklyData(Object.values(weeklyMap).sort((a, b) => a.period.localeCompare(b.period)));
    setMonthlyData(Object.values(monthlyMap).sort((a, b) => a.period.localeCompare(b.period)));
    setOwnerReports(Object.values(ownerMap).sort((a, b) => b.total_rebate - a.total_rebate));
    setVehicleReports(Object.values(vehicleMap).sort((a, b) => b.total_litres - a.total_litres));
    setTotals({
      litres: totalLitres,
      amount: totalAmount,
      rebate: totalRebate,
      transactions: transactions?.length || 0
    });
    setLoading(false);
  };

  const exportToCSV = (data: any[], filename: string) => {
    const headers = Object.keys(data[0] || {}).join(',');
    const rows = data.map(row => Object.values(row).join(','));
    const csv = [headers, ...rows].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const generateMonths = () => {
    const months = [];
    for (let i = 0; i < 12; i++) {
      const date = subMonths(new Date(), i);
      months.push({
        value: format(date, 'yyyy-MM'),
        label: format(date, 'MMMM yyyy')
      });
    }
    return months;
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Reports</h1>
            <p className="text-muted-foreground">
              Consumption and financial reports
            </p>
          </div>
          <div className="flex gap-3">
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {generateMonths().map(m => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Fuel className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Fuel</p>
                <p className="text-2xl font-bold font-mono">{totals.litres.toLocaleString()}L</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-accent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Revenue</p>
                <p className="text-2xl font-bold font-mono">R{totals.amount.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-success/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Rebates</p>
                <p className="text-2xl font-bold font-mono text-success">R{totals.rebate.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <FileText className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Transactions</p>
                <p className="text-2xl font-bold font-mono">{totals.transactions}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Report Tabs */}
        <Tabs defaultValue="daily" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="daily">Daily</TabsTrigger>
            <TabsTrigger value="weekly">Weekly</TabsTrigger>
            <TabsTrigger value="monthly">Monthly</TabsTrigger>
            <TabsTrigger value="vehicles">By Vehicle</TabsTrigger>
            <TabsTrigger value="owners">By Owner</TabsTrigger>
          </TabsList>

          <TabsContent value="daily" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">Daily Consumption</h3>
              <Button variant="outline" size="sm" onClick={() => exportToCSV(dailyData, 'daily_report')}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Litres</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Amount</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Rebate</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loading ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">Loading...</td>
                      </tr>
                    ) : dailyData.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">No data for this period</td>
                      </tr>
                    ) : (
                      dailyData.map((row) => (
                        <tr key={row.period} className="hover:bg-muted/30">
                          <td className="px-6 py-4 whitespace-nowrap">{format(new Date(row.period), 'EEE, dd MMM')}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono">{row.total_litres.toFixed(1)}L</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono">R{row.total_amount.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-success">R{row.total_rebate.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">{row.transaction_count}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="weekly" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">Weekly Consumption</h3>
              <Button variant="outline" size="sm" onClick={() => exportToCSV(weeklyData, 'weekly_report')}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Week Starting</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Litres</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Amount</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Rebate</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {weeklyData.map((row) => (
                      <tr key={row.period} className="hover:bg-muted/30">
                        <td className="px-6 py-4 whitespace-nowrap">{format(new Date(row.period), 'dd MMM yyyy')}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono">{row.total_litres.toFixed(1)}L</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono">R{row.total_amount.toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-success">R{row.total_rebate.toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">{row.transaction_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="monthly" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">Monthly Consumption</h3>
              <Button variant="outline" size="sm" onClick={() => exportToCSV(monthlyData, 'monthly_report')}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Month</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Litres</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Amount</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Rebate</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {monthlyData.map((row) => (
                      <tr key={row.period} className="hover:bg-muted/30">
                        <td className="px-6 py-4 whitespace-nowrap font-medium">{format(new Date(row.period + '-01'), 'MMMM yyyy')}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono">{row.total_litres.toFixed(1)}L</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono">R{row.total_amount.toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-success">R{row.total_rebate.toFixed(2)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">{row.transaction_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="owners" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">Consumption by Owner</h3>
              <Button variant="outline" size="sm" onClick={() => exportToCSV(ownerReports.map(o => ({
                owner: o.owner_name,
                vehicles: o.vehicle_count,
                litres: o.total_litres,
                rebate: o.total_rebate
              })), 'owner_report')}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Owner</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Vehicles</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Total Litres</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Total Rebate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ownerReports.map((owner) => (
                      <tr key={owner.owner_id} className="hover:bg-muted/30">
                        <td className="px-6 py-4 whitespace-nowrap font-medium">{owner.owner_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">{owner.vehicle_count}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono">{owner.total_litres.toFixed(1)}L</td>
                        <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-success font-bold">
                          R{owner.total_rebate.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="vehicles" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold">Consumption by Vehicle</h3>
              <Button variant="outline" size="sm" onClick={() => exportToCSV(vehicleReports.map(v => ({
                registration: v.registration_number,
                owner: v.owner_name,
                litres: v.total_litres,
                amount: v.total_amount,
                rebate: v.total_rebate,
                transactions: v.transaction_count
              })), 'vehicle_report')}>
                <Download className="h-4 w-4 mr-2" />
                Export CSV
              </Button>
            </div>
            <div className="glass-card rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Registration</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Owner</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Litres</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Amount</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Rebate</th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Transactions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {loading ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">Loading...</td>
                      </tr>
                    ) : vehicleReports.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">No data for this period</td>
                      </tr>
                    ) : (
                      vehicleReports.map((vehicle) => (
                        <tr key={vehicle.vehicle_id} className="hover:bg-muted/30">
                          <td className="px-6 py-4 whitespace-nowrap font-medium flex items-center gap-2">
                            <Car className="h-4 w-4 text-muted-foreground" />
                            {vehicle.registration_number}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-muted-foreground">{vehicle.owner_name}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono">{vehicle.total_litres.toFixed(1)}L</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono">R{vehicle.total_amount.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right font-mono text-success">R{vehicle.total_rebate.toFixed(2)}</td>
                          <td className="px-6 py-4 whitespace-nowrap text-right">{vehicle.transaction_count}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};

export default Reports;
