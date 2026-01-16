import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  ClipboardCheck, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  Calendar,
  Calculator
} from 'lucide-react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface Reconciliation {
  id: string;
  reconciliation_date: string;
  opening_meter_reading: number;
  closing_meter_reading: number;
  meter_litres_sold: number;
  system_litres_dispensed: number;
  variance_litres: number | null;
  variance_percentage: number | null;
  status: string;
  notes: string | null;
}

const Reconciliation = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [reconciliations, setReconciliations] = useState<Reconciliation[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    reconciliation_date: new Date().toISOString().split('T')[0],
    opening_meter_reading: '',
    closing_meter_reading: '',
    notes: '',
  });

  useEffect(() => {
    fetchReconciliations();
  }, []);

  const fetchReconciliations = async () => {
    const { data, error } = await supabase
      .from('daily_reconciliations')
      .select('*')
      .order('reconciliation_date', { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch reconciliations",
        variant: "destructive",
      });
    } else {
      setReconciliations(data || []);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const openingMeter = Number(formData.opening_meter_reading);
    const closingMeter = Number(formData.closing_meter_reading);
    const meterLitres = closingMeter - openingMeter;

    // Get system dispensed litres for the day
    const startOfDay = new Date(formData.reconciliation_date);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(formData.reconciliation_date);
    endOfDay.setHours(23, 59, 59, 999);

    const { data: transactions } = await supabase
      .from('fuel_transactions')
      .select('litres')
      .gte('transaction_date', startOfDay.toISOString())
      .lte('transaction_date', endOfDay.toISOString());

    const systemLitres = transactions?.reduce((sum, t) => sum + Number(t.litres), 0) || 0;
    const varianceLitres = meterLitres - systemLitres;
    const variancePercentage = systemLitres > 0 ? (varianceLitres / systemLitres) * 100 : 0;

    // Determine status based on variance
    let status = 'approved';
    if (Math.abs(variancePercentage) > 5) {
      status = 'flagged';
    } else if (Math.abs(variancePercentage) > 2) {
      status = 'pending';
    }

    const { error } = await supabase.from('daily_reconciliations').insert({
      reconciliation_date: formData.reconciliation_date,
      opening_meter_reading: openingMeter,
      closing_meter_reading: closingMeter,
      system_litres_dispensed: systemLitres,
      variance_litres: varianceLitres,
      variance_percentage: variancePercentage,
      status,
      notes: formData.notes || null,
      reconciled_by: user?.id,
    });

    if (error) {
      if (error.code === '23505') {
        toast({
          title: "Already exists",
          description: "A reconciliation for this date already exists",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to create reconciliation",
          variant: "destructive",
        });
      }
    } else {
      toast({
        title: "Reconciliation Complete",
        description: status === 'flagged' 
          ? `Variance of ${varianceLitres.toFixed(1)}L flagged for review`
          : `Reconciliation recorded successfully`,
        variant: status === 'flagged' ? 'destructive' : 'default',
      });
      
      setFormData({
        reconciliation_date: new Date().toISOString().split('T')[0],
        opening_meter_reading: '',
        closing_meter_reading: '',
        notes: '',
      });
      setIsDialogOpen(false);
      fetchReconciliations();
    }
  };

  const getStatusBadge = (status: string, variancePercentage: number | null) => {
    const variance = variancePercentage ?? 0;
    switch (status) {
      case 'approved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-success/10 text-success">
            <CheckCircle className="h-3 w-3" />
            Approved
          </span>
        );
      case 'flagged':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-destructive/10 text-destructive">
            <XCircle className="h-3 w-3" />
            Flagged
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-warning/10 text-warning">
            <AlertTriangle className="h-3 w-3" />
            Pending
          </span>
        );
    }
  };

  const meterLitresCalc = Number(formData.closing_meter_reading) - Number(formData.opening_meter_reading);

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Daily Reconciliation</h1>
            <p className="text-muted-foreground">
              Compare meter readings with system records
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="fuel" className="gap-2">
                <ClipboardCheck className="h-4 w-4" />
                New Reconciliation
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Daily Meter Reconciliation</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <Label htmlFor="date">Reconciliation Date</Label>
                  <Input
                    id="date"
                    type="date"
                    required
                    value={formData.reconciliation_date}
                    onChange={(e) => setFormData({ ...formData, reconciliation_date: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="opening">Opening Meter</Label>
                    <Input
                      id="opening"
                      type="number"
                      step="0.01"
                      required
                      placeholder="00000.00"
                      value={formData.opening_meter_reading}
                      onChange={(e) => setFormData({ ...formData, opening_meter_reading: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="closing">Closing Meter</Label>
                    <Input
                      id="closing"
                      type="number"
                      step="0.01"
                      required
                      placeholder="00000.00"
                      value={formData.closing_meter_reading}
                      onChange={(e) => setFormData({ ...formData, closing_meter_reading: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                </div>

                {formData.opening_meter_reading && formData.closing_meter_reading && (
                  <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Meter Litres Sold</span>
                      <span className="font-mono font-bold text-xl text-primary">
                        {meterLitresCalc.toFixed(2)}L
                      </span>
                    </div>
                  </div>
                )}

                <div>
                  <Label htmlFor="notes">Notes (optional)</Label>
                  <Input
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Any notes about the day..."
                  />
                </div>

                <Button type="submit" variant="fuel" className="w-full">
                  Complete Reconciliation
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Info Banner */}
        <div className="glass-card rounded-xl p-6 border-l-4 border-l-primary">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <Calculator className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold">How Reconciliation Works</h3>
              <p className="text-muted-foreground text-sm">
                Compare the physical meter readings against the system-recorded fuel dispensed. 
                Variances over 2% are flagged for review, and over 5% require investigation.
              </p>
            </div>
          </div>
        </div>

        {/* Reconciliation Table */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-bold">Reconciliation History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Opening</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Closing</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Meter</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">System</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Variance</th>
                  <th className="px-6 py-3 text-center text-xs font-medium text-muted-foreground uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      Loading...
                    </td>
                  </tr>
                ) : reconciliations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      No reconciliations recorded yet
                    </td>
                  </tr>
                ) : (
                  reconciliations.map((rec) => (
                    <tr key={rec.id} className="hover:bg-muted/30">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {format(new Date(rec.reconciliation_date), 'dd MMM yyyy')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {Number(rec.opening_meter_reading).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {Number(rec.closing_meter_reading).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {Number(rec.meter_litres_sold).toFixed(1)}L
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {Number(rec.system_litres_dispensed).toFixed(1)}L
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className={`font-mono ${
                          Math.abs(Number(rec.variance_litres)) > 10 
                            ? 'text-destructive' 
                            : Math.abs(Number(rec.variance_litres)) > 5 
                              ? 'text-warning' 
                              : 'text-success'
                        }`}>
                          {Number(rec.variance_litres) > 0 ? '+' : ''}{Number(rec.variance_litres).toFixed(1)}L
                          <span className="text-xs ml-1">
                            ({Number(rec.variance_percentage).toFixed(1)}%)
                          </span>
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        {getStatusBadge(rec.status, rec.variance_percentage)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Reconciliation;
