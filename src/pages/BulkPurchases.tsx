import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { 
  Plus, 
  Truck, 
  Package,
  TrendingUp,
  Calendar,
  DollarSign
} from 'lucide-react';
import { format } from 'date-fns';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

interface BulkPurchase {
  id: string;
  purchase_date: string;
  supplier_name: string | null;
  total_litres: number;
  price_per_litre: number;
  total_cost: number;
  remaining_litres: number;
  invoice_number: string | null;
}

const BulkPurchases = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [purchases, setPurchases] = useState<BulkPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [inventoryStock, setInventoryStock] = useState(0);
  
  const [formData, setFormData] = useState({
    supplier_name: '',
    total_litres: '',
    price_per_litre: '',
    invoice_number: '',
    purchase_date: new Date().toISOString().split('T')[0],
  });

  useEffect(() => {
    fetchPurchases();
    fetchInventory();
  }, []);

  const fetchPurchases = async () => {
    const { data, error } = await supabase
      .from('bulk_purchases')
      .select('*')
      .order('purchase_date', { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to fetch bulk purchases",
        variant: "destructive",
      });
    } else {
      setPurchases(data || []);
    }
    setLoading(false);
  };

  const fetchInventory = async () => {
    const { data } = await supabase
      .from('fuel_inventory')
      .select('current_stock_litres')
      .limit(1)
      .maybeSingle();

    if (data) {
      setInventoryStock(Number(data.current_stock_litres));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const totalLitres = Number(formData.total_litres);
    const pricePerLitre = Number(formData.price_per_litre);
    const totalCost = totalLitres * pricePerLitre;

    const { error } = await supabase.from('bulk_purchases').insert({
      supplier_name: formData.supplier_name || null,
      total_litres: totalLitres,
      price_per_litre: pricePerLitre,
      total_cost: totalCost,
      remaining_litres: totalLitres,
      invoice_number: formData.invoice_number || null,
      purchase_date: formData.purchase_date,
      created_by: user?.id,
    });

    if (error) {
      toast({
        title: "Error",
        description: error.message || "Failed to add bulk purchase",
        variant: "destructive",
      });
    } else {
      // Update inventory
      await supabase
        .from('fuel_inventory')
        .update({ 
          current_stock_litres: inventoryStock + totalLitres,
          updated_at: new Date().toISOString(),
          updated_by: user?.id
        })
        .neq('id', '00000000-0000-0000-0000-000000000000');

      toast({
        title: "Bulk purchase added",
        description: `${totalLitres}L added to inventory at R${pricePerLitre}/L`,
      });
      
      setFormData({
        supplier_name: '',
        total_litres: '',
        price_per_litre: '',
        invoice_number: '',
        purchase_date: new Date().toISOString().split('T')[0],
      });
      setIsDialogOpen(false);
      fetchPurchases();
      fetchInventory();
    }
  };

  const totalRemainingLitres = purchases.reduce((sum, p) => sum + Number(p.remaining_litres), 0);
  const currentCostPerLitre = purchases.find(p => Number(p.remaining_litres) > 0)?.price_per_litre || 0;

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Bulk Purchases</h1>
            <p className="text-muted-foreground">
              Manage fuel procurement and inventory
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="fuel" className="gap-2">
                <Plus className="h-4 w-4" />
                Add Purchase
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px]">
              <DialogHeader>
                <DialogTitle>Record Bulk Purchase</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <Label htmlFor="supplier">Supplier Name</Label>
                    <Input
                      id="supplier"
                      value={formData.supplier_name}
                      onChange={(e) => setFormData({ ...formData, supplier_name: e.target.value })}
                      placeholder="e.g., Shell, BP, Engen"
                    />
                  </div>
                  <div>
                    <Label htmlFor="litres">Total Litres</Label>
                    <Input
                      id="litres"
                      type="number"
                      step="0.01"
                      required
                      value={formData.total_litres}
                      onChange={(e) => setFormData({ ...formData, total_litres: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="price">Price per Litre (R)</Label>
                    <Input
                      id="price"
                      type="number"
                      step="0.01"
                      required
                      value={formData.price_per_litre}
                      onChange={(e) => setFormData({ ...formData, price_per_litre: e.target.value })}
                      className="font-mono"
                    />
                  </div>
                  <div>
                    <Label htmlFor="invoice">Invoice Number</Label>
                    <Input
                      id="invoice"
                      value={formData.invoice_number}
                      onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                      placeholder="INV-001"
                    />
                  </div>
                  <div>
                    <Label htmlFor="date">Purchase Date</Label>
                    <Input
                      id="date"
                      type="date"
                      required
                      value={formData.purchase_date}
                      onChange={(e) => setFormData({ ...formData, purchase_date: e.target.value })}
                    />
                  </div>
                </div>
                
                {formData.total_litres && formData.price_per_litre && (
                  <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Total Cost</span>
                      <span className="font-mono font-bold text-xl text-primary">
                        R{(Number(formData.total_litres) * Number(formData.price_per_litre)).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                <Button type="submit" variant="fuel" className="w-full">
                  Record Purchase
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Package className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Current Stock</p>
                <p className="text-2xl font-bold font-mono">{totalRemainingLitres.toFixed(0)}L</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-success/10 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Current Cost (FIFO)</p>
                <p className="text-2xl font-bold font-mono">R{Number(currentCostPerLitre).toFixed(2)}</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
                <Truck className="h-6 w-6 text-accent" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total Purchases</p>
                <p className="text-2xl font-bold font-mono">{purchases.length}</p>
              </div>
            </div>
          </div>
          <div className="glass-card rounded-xl p-6">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-warning/10 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-warning" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Active Batches</p>
                <p className="text-2xl font-bold font-mono">
                  {purchases.filter(p => Number(p.remaining_litres) > 0).length}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Purchases Table */}
        <div className="glass-card rounded-xl overflow-hidden">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-bold">Purchase History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Supplier</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Litres</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Price/L</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Total</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-muted-foreground uppercase">Remaining</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground uppercase">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      Loading...
                    </td>
                  </tr>
                ) : purchases.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      No bulk purchases recorded yet
                    </td>
                  </tr>
                ) : (
                  purchases.map((purchase) => (
                    <tr key={purchase.id} className="hover:bg-muted/30">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                          {format(new Date(purchase.purchase_date), 'dd MMM yyyy')}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap font-medium">
                        {purchase.supplier_name || 'N/A'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        {Number(purchase.total_litres).toLocaleString()}L
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono">
                        R{Number(purchase.price_per_litre).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right font-mono font-medium">
                        R{Number(purchase.total_cost).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className={`font-mono px-2 py-1 rounded ${
                          Number(purchase.remaining_litres) > 0 
                            ? 'bg-success/10 text-success' 
                            : 'bg-muted text-muted-foreground'
                        }`}>
                          {Number(purchase.remaining_litres).toLocaleString()}L
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-muted-foreground">
                        {purchase.invoice_number || '-'}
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

export default BulkPurchases;
