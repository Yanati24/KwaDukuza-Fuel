import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { 
  Calendar, 
  Download, 
  Search, 
  Fuel, 
  Check, 
  X,
  ChevronLeft,
  ChevronRight 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

const Transactions = () => {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<'today' | 'week' | 'month' | 'all'>('all');
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  useEffect(() => {
    fetchTransactions();
  }, [dateFilter, page]);

  const fetchTransactions = async () => {
    setLoading(true);
    
    let query = supabase
      .from('fuel_transactions')
      .select(`
        *,
        vehicles (
          registration_number,
          make,
          model,
          taxi_owners (owner_name)
        )
      `)
      .order('transaction_date', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    // Date filters
    const now = new Date();
    if (dateFilter === 'today') {
      const today = new Date(now.setHours(0, 0, 0, 0)).toISOString();
      query = query.gte('transaction_date', today);
    } else if (dateFilter === 'week') {
      const weekAgo = new Date(now.setDate(now.getDate() - 7)).toISOString();
      query = query.gte('transaction_date', weekAgo);
    } else if (dateFilter === 'month') {
      const monthAgo = new Date(now.setMonth(now.getMonth() - 1)).toISOString();
      query = query.gte('transaction_date', monthAgo);
    }

    const { data, error } = await query;
    
    if (!error && data) {
      setTransactions(data);
    }
    setLoading(false);
  };

  const filteredTransactions = transactions.filter(tx =>
    tx.vehicles?.registration_number?.toLowerCase().includes(search.toLowerCase()) ||
    tx.vehicles?.taxi_owners?.owner_name?.toLowerCase().includes(search.toLowerCase())
  );

  const totalLitres = filteredTransactions.reduce((sum, tx) => sum + Number(tx.litres), 0);
  const totalAmount = filteredTransactions.reduce((sum, tx) => sum + Number(tx.total_amount), 0);
  const totalRebates = filteredTransactions.reduce((sum, tx) => sum + Number(tx.rebate_amount), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Transactions</h1>
            <p className="text-muted-foreground">View and export fuel transaction history</p>
          </div>
          <Button variant="outline" className="gap-2">
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>

        {/* Summary Cards */}
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="glass-card rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Total Litres</p>
            <p className="text-2xl font-mono font-bold">{totalLitres.toFixed(2)}L</p>
          </div>
          <div className="glass-card rounded-xl p-4">
            <p className="text-sm text-muted-foreground">Total Amount</p>
            <p className="text-2xl font-mono font-bold">R{totalAmount.toFixed(2)}</p>
          </div>
          <div className="glass-card rounded-xl p-4 border-success/20 bg-success/5">
            <p className="text-sm text-success">Total Rebates</p>
            <p className="text-2xl font-mono font-bold text-success">R{totalRebates.toFixed(2)}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="glass-card rounded-xl p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by vehicle or owner..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="flex gap-2">
              {(['today', 'week', 'month', 'all'] as const).map((filter) => (
                <Button
                  key={filter}
                  variant={dateFilter === filter ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => {
                    setDateFilter(filter);
                    setPage(0);
                  }}
                >
                  {filter === 'all' ? 'All Time' : filter.charAt(0).toUpperCase() + filter.slice(1)}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="text-left p-4 font-medium text-muted-foreground">Date & Time</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Vehicle</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Owner</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Litres</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Amount</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Rebate</th>
                  <th className="text-center p-4 font-medium text-muted-foreground">Verified</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      Loading transactions...
                    </td>
                  </tr>
                ) : filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      <Fuel className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      No transactions found
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => (
                    <tr 
                      key={tx.id} 
                      className="border-b border-border/50 hover:bg-muted/30 transition-colors"
                    >
                      <td className="p-4">
                        <p className="font-medium">
                          {format(new Date(tx.transaction_date), 'dd MMM yyyy')}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {format(new Date(tx.transaction_date), 'HH:mm')}
                        </p>
                      </td>
                      <td className="p-4">
                        <p className="font-mono font-bold">
                          {tx.vehicles?.registration_number}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {tx.vehicles?.make} {tx.vehicles?.model}
                        </p>
                      </td>
                      <td className="p-4 text-sm">
                        {tx.vehicles?.taxi_owners?.owner_name}
                      </td>
                      <td className="p-4 text-right font-mono font-bold">
                        {Number(tx.litres).toFixed(2)}L
                      </td>
                      <td className="p-4 text-right font-mono">
                        R{Number(tx.total_amount).toFixed(2)}
                      </td>
                      <td className="p-4 text-right font-mono text-success">
                        R{Number(tx.rebate_amount).toFixed(2)}
                      </td>
                      <td className="p-4">
                        <div className="flex justify-center gap-2">
                          <div className={cn(
                            "h-6 w-6 rounded-full flex items-center justify-center",
                            tx.disc_scan_verified 
                              ? "bg-success/10 text-success" 
                              : "bg-muted text-muted-foreground"
                          )}>
                            {tx.disc_scan_verified ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          </div>
                          <div className={cn(
                            "h-6 w-6 rounded-full flex items-center justify-center",
                            tx.meter_scan_verified 
                              ? "bg-success/10 text-success" 
                              : "bg-muted text-muted-foreground"
                          )}>
                            {tx.meter_scan_verified ? <Check className="h-3 w-3" /> : <X className="h-3 w-3" />}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          
          {/* Pagination */}
          <div className="flex items-center justify-between p-4 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Showing {filteredTransactions.length} transactions
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage(p => p - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={transactions.length < PAGE_SIZE}
                onClick={() => setPage(p => p + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Transactions;
