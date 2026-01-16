import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { StatCard } from '@/components/dashboard/StatCard';
import { RecentTransactions } from '@/components/dashboard/RecentTransactions';
import { Button } from '@/components/ui/button';
import { Fuel, Car, Users, TrendingUp, Plus, ScanLine, ReceiptText } from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useUserRole } from '@/hooks/useUserRole';
import { useAuth } from '@/hooks/useAuth';

const Dashboard = () => {
  const { user } = useAuth();
  const { isAdmin, isOwner } = useUserRole();
  
  const [stats, setStats] = useState({
    todayLitres: 0,
    weekLitres: 0,
    monthLitres: 0,
    totalVehicles: 0,
    totalOwners: 0,
    todayRebates: 0,
  });

  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);

  useEffect(() => {
    const fetchStats = async () => {
      if (!user) return;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      
      const monthAgo = new Date(today);
      monthAgo.setMonth(monthAgo.getMonth() - 1);

      if (isAdmin) {
        // Admin sees all data
        const { data: todayData } = await supabase
          .from('fuel_transactions')
          .select('litres, rebate_amount')
          .gte('transaction_date', today.toISOString());

        const { count: vehicleCount } = await supabase
          .from('vehicles')
          .select('*', { count: 'exact', head: true });

        const { count: ownerCount } = await supabase
          .from('taxi_owners')
          .select('*', { count: 'exact', head: true });

        const todayLitres = todayData?.reduce((sum, t) => sum + Number(t.litres), 0) || 0;
        const todayRebates = todayData?.reduce((sum, t) => sum + Number(t.rebate_amount), 0) || 0;

        setStats({
          todayLitres,
          weekLitres: 0,
          monthLitres: 0,
          totalVehicles: vehicleCount || 0,
          totalOwners: ownerCount || 0,
          todayRebates,
        });
      } else if (isOwner) {
        // Owner sees only their vehicles and transactions
        // First get the owner record linked to this user
        const { data: ownerData } = await supabase
          .from('taxi_owners')
          .select('id')
          .eq('user_id', user.id)
          .maybeSingle();

        if (ownerData) {
          // Get owner's vehicles
          const { data: vehicles, count: vehicleCount } = await supabase
            .from('vehicles')
            .select('id', { count: 'exact' })
            .eq('owner_id', ownerData.id);

          const vehicleIds = vehicles?.map(v => v.id) || [];

          if (vehicleIds.length > 0) {
            // Get today's transactions for owner's vehicles
            const { data: todayData } = await supabase
              .from('fuel_transactions')
              .select('litres, rebate_amount')
              .in('vehicle_id', vehicleIds)
              .gte('transaction_date', today.toISOString());

            const todayLitres = todayData?.reduce((sum, t) => sum + Number(t.litres), 0) || 0;
            const todayRebates = todayData?.reduce((sum, t) => sum + Number(t.rebate_amount), 0) || 0;

            setStats({
              todayLitres,
              weekLitres: 0,
              monthLitres: 0,
              totalVehicles: vehicleCount || 0,
              totalOwners: 1,
              todayRebates,
            });
          }
        }
      }
    };

    fetchStats();
  }, [user, isAdmin, isOwner]);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">
              {isOwner ? 'My Fleet Dashboard' : 'Dashboard'}
            </h1>
            <p className="text-muted-foreground">
              {isOwner 
                ? 'Overview of your vehicles and fuel consumption'
                : 'Welcome to Kwadukuza Fuel Management System'}
            </p>
          </div>
          {isAdmin && (
            <div className="flex gap-3 flex-wrap">
              <Link to="/scan">
                <Button variant="outline" className="gap-2">
                  <ScanLine className="h-4 w-4" />
                  Scan Vehicle
                </Button>
              </Link>
              <Link to="/scan-receipt">
                <Button variant="outline" className="gap-2">
                  <ReceiptText className="h-4 w-4" />
                  Scan Receipt
                </Button>
              </Link>
              <Link to="/fill">
                <Button variant="fuel" className="gap-2">
                  <Plus className="h-4 w-4" />
                  New Transaction
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Today's Fuel"
            value={`${stats.todayLitres.toFixed(1)}L`}
            subtitle="Litres dispensed"
            icon={<Fuel className="h-6 w-6" />}
            variant="primary"
          />
          <StatCard
            title="Today's Rebates"
            value={`R${stats.todayRebates.toFixed(2)}`}
            subtitle="@ R1.00 per litre"
            icon={<TrendingUp className="h-6 w-6" />}
            variant="success"
          />
          <StatCard
            title="Fleet Size"
            value={stats.totalVehicles}
            subtitle={isOwner ? "Your vehicles" : "Active vehicles"}
            icon={<Car className="h-6 w-6" />}
            variant="default"
          />
          {isAdmin && (
            <StatCard
              title="Total Members"
              value={stats.totalOwners}
              subtitle="Taxi owners"
              icon={<Users className="h-6 w-6" />}
              variant="warning"
            />
          )}
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Recent Transactions */}
          <div className="lg:col-span-2">
            <RecentTransactions transactions={recentTransactions} />
          </div>

          {/* Quick Actions - Admin only */}
          {isAdmin && (
            <div className="glass-card rounded-xl p-6">
              <h2 className="text-lg font-bold mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <Link to="/fill" className="block">
                  <Button variant="fuel" className="w-full justify-start gap-3" size="lg">
                    <Fuel className="h-5 w-5" />
                    Record Fuel Fill
                  </Button>
                </Link>
                <Link to="/scan" className="block">
                  <Button variant="scan" className="w-full justify-start gap-3" size="lg">
                    <ScanLine className="h-5 w-5" />
                    Scan Vehicle Disc
                  </Button>
                </Link>
                <Link to="/scan-receipt" className="block">
                  <Button variant="outline" className="w-full justify-start gap-3" size="lg">
                    <ReceiptText className="h-5 w-5" />
                    Scan Fuel Receipt
                  </Button>
                </Link>
                <Link to="/vehicles" className="block">
                  <Button variant="secondary" className="w-full justify-start gap-3" size="lg">
                    <Car className="h-5 w-5" />
                    View All Vehicles
                  </Button>
                </Link>
                <Link to="/transactions" className="block">
                  <Button variant="outline" className="w-full justify-start gap-3" size="lg">
                    <TrendingUp className="h-5 w-5" />
                    View Reports
                  </Button>
                </Link>
              </div>
            </div>
          )}
          
          {/* Owner quick actions */}
          {isOwner && (
            <div className="glass-card rounded-xl p-6">
              <h2 className="text-lg font-bold mb-4">Quick Actions</h2>
              <div className="space-y-3">
                <Link to="/vehicles" className="block">
                  <Button variant="secondary" className="w-full justify-start gap-3" size="lg">
                    <Car className="h-5 w-5" />
                    View My Vehicles
                  </Button>
                </Link>
                <Link to="/transactions" className="block">
                  <Button variant="outline" className="w-full justify-start gap-3" size="lg">
                    <TrendingUp className="h-5 w-5" />
                    View Transactions
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Rebate Info Banner */}
        <div className="glass-card rounded-xl p-6 border-l-4 border-l-primary">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <TrendingUp className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold">Current Rebate Rate</h3>
              <p className="text-muted-foreground text-sm">
                Members earn <span className="font-mono font-bold text-primary">R1.00</span> per litre rebate on all fuel purchases. 
                Savings are distributed every 6 months based on consumption.
              </p>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;
