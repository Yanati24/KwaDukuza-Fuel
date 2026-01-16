import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Car, Search, Plus, Fuel, User, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const Vehicles = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [owners, setOwners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [vehicleTransactions, setVehicleTransactions] = useState<any[]>([]);
  const [loadingTransactions, setLoadingTransactions] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [editVehicle, setEditVehicle] = useState<any>(null);
  const [deleteVehicle, setDeleteVehicle] = useState<any>(null);
  const [deleting, setDeleting] = useState(false);

  // Form state
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [discNumber, setDiscNumber] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');

  useEffect(() => {
    fetchVehicles();
    fetchOwners();
    checkAdminRole();
  }, [user]);

  const checkAdminRole = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();
    setIsAdmin(!!data);
  };

  const fetchVehicles = async () => {
    const { data, error } = await supabase
      .from('vehicles')
      .select(`
        *,
        taxi_owners (owner_name, contact_number)
      `)
      .order('registration_number');

    if (!error && data) {
      setVehicles(data);
    }
    setLoading(false);
  };

  const fetchOwners = async () => {
    const { data, error } = await supabase
      .from('taxi_owners')
      .select('id, owner_name')
      .order('owner_name');

    if (!error && data) {
      setOwners(data);
    }
  };

  const handleViewHistory = async (vehicle: any) => {
    setSelectedVehicle(vehicle);
    setLoadingTransactions(true);
    
    const { data, error } = await supabase
      .from('fuel_transactions')
      .select('*')
      .eq('vehicle_id', vehicle.id)
      .order('transaction_date', { ascending: false })
      .limit(10);
    
    if (!error && data) {
      setVehicleTransactions(data);
    }
    setLoadingTransactions(false);
  };

  const handleAddVehicle = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!registrationNumber.trim() || !discNumber.trim() || !ownerId) {
      toast({
        title: "Required fields",
        description: "Please fill in registration, disc number, and select an owner",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);

    try {
      const { error } = await supabase.from('vehicles').insert({
        registration_number: registrationNumber.toUpperCase().trim(),
        disc_number: discNumber.toUpperCase().trim(),
        owner_id: ownerId,
        make: make.trim() || null,
        model: model.trim() || null,
        year: year ? parseInt(year) : null,
      });

      if (error) throw error;

      toast({
        title: "Vehicle added",
        description: `${registrationNumber.toUpperCase()} has been registered`,
      });

      // Reset form and close dialog
      setRegistrationNumber('');
      setDiscNumber('');
      setOwnerId('');
      setMake('');
      setModel('');
      setYear('');
      setShowAddDialog(false);
      fetchVehicles();
    } catch (error: any) {
      toast({
        title: "Error adding vehicle",
        description: error.message || "Failed to add vehicle",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEditVehicle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editVehicle) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('vehicles')
        .update({
          registration_number: registrationNumber.toUpperCase().trim(),
          disc_number: discNumber.toUpperCase().trim(),
          owner_id: ownerId,
          make: make.trim() || null,
          model: model.trim() || null,
          year: year ? parseInt(year) : null,
        })
        .eq('id', editVehicle.id);

      if (error) throw error;

      toast({
        title: "Vehicle updated",
        description: `${registrationNumber.toUpperCase()} has been updated`,
      });

      resetForm();
      setEditVehicle(null);
      fetchVehicles();
    } catch (error: any) {
      toast({
        title: "Error updating vehicle",
        description: error.message || "Failed to update vehicle",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVehicle = async () => {
    if (!deleteVehicle) return;

    setDeleting(true);
    try {
      const { error } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', deleteVehicle.id);

      if (error) throw error;

      toast({
        title: "Vehicle deleted",
        description: `${deleteVehicle.registration_number} has been removed`,
      });

      setDeleteVehicle(null);
      fetchVehicles();
    } catch (error: any) {
      toast({
        title: "Error deleting vehicle",
        description: error.message || "Failed to delete vehicle. It may have fuel transactions.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const resetForm = () => {
    setRegistrationNumber('');
    setDiscNumber('');
    setOwnerId('');
    setMake('');
    setModel('');
    setYear('');
  };

  const openEditDialog = (vehicle: any) => {
    setEditVehicle(vehicle);
    setRegistrationNumber(vehicle.registration_number || '');
    setDiscNumber(vehicle.disc_number || '');
    setOwnerId(vehicle.owner_id || '');
    setMake(vehicle.make || '');
    setModel(vehicle.model || '');
    setYear(vehicle.year?.toString() || '');
  };

  const filteredVehicles = vehicles.filter(v =>
    v.registration_number?.toLowerCase().includes(search.toLowerCase()) ||
    v.disc_number?.toLowerCase().includes(search.toLowerCase()) ||
    v.taxi_owners?.owner_name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Vehicles</h1>
            <p className="text-muted-foreground">
              Manage registered taxis ({vehicles.length} total)
            </p>
          </div>
          <Button variant="fuel" className="gap-2" onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4" />
            Add Vehicle
          </Button>
        </div>

        {/* Search */}
        <div className="glass-card rounded-xl p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by registration, disc number, or owner..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Vehicles Grid */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading vehicles...
          </div>
        ) : filteredVehicles.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <Car className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-bold text-lg mb-1">No vehicles found</h3>
            <p className="text-sm text-muted-foreground">
              {search ? 'Try a different search term' : 'Add vehicles to get started'}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVehicles.map((vehicle, index) => (
              <div
                key={vehicle.id}
                className={cn(
                  "glass-card rounded-xl p-5 hover:scale-[1.02] transition-all cursor-pointer",
                  "animate-fade-in"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Car className="h-6 w-6 text-primary" />
                  </div>
                  <span className={cn(
                    "text-xs font-medium px-2 py-1 rounded-full",
                    vehicle.is_active 
                      ? "bg-success/10 text-success" 
                      : "bg-muted text-muted-foreground"
                  )}>
                    {vehicle.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <h3 className="font-mono text-xl font-bold mb-1">
                  {vehicle.registration_number}
                </h3>
                <p className="text-sm text-muted-foreground mb-3">
                  {vehicle.make} {vehicle.model} {vehicle.year && `(${vehicle.year})`}
                </p>

                <div className="space-y-2 pt-3 border-t border-border">
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span>{vehicle.taxi_owners?.owner_name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-mono">Disc: {vehicle.disc_number}</span>
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1 gap-2"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewHistory(vehicle);
                  }}
                  >
                    <Fuel className="h-4 w-4" />
                    View
                  </Button>
                  {isAdmin && (
                    <>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditDialog(vehicle);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteVehicle(vehicle);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Vehicle Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Vehicle</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddVehicle} className="space-y-4">
            <div>
              <Label htmlFor="registrationNumber">Registration Number *</Label>
              <Input
                id="registrationNumber"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                placeholder="e.g., ND 123 456"
                className="font-mono"
                required
              />
            </div>
            <div>
              <Label htmlFor="discNumber">Disc Number *</Label>
              <Input
                id="discNumber"
                value={discNumber}
                onChange={(e) => setDiscNumber(e.target.value.toUpperCase())}
                placeholder="e.g., KZN 12345"
                className="font-mono"
                required
              />
            </div>
            <div>
              <Label htmlFor="owner">Owner *</Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select owner" />
                </SelectTrigger>
                <SelectContent>
                  {owners.map((owner) => (
                    <SelectItem key={owner.id} value={owner.id}>
                      {owner.owner_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {owners.length === 0 && (
                <p className="text-xs text-muted-foreground mt-1">
                  No owners yet. Add an owner first.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="make">Make</Label>
                <Input
                  id="make"
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                  placeholder="e.g., Toyota"
                />
              </div>
              <div>
                <Label htmlFor="model">Model</Label>
                <Input
                  id="model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g., Quantum"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="year">Year</Label>
              <Input
                id="year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g., 2020"
                min="1990"
                max={new Date().getFullYear() + 1}
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                className="flex-1"
                onClick={() => {
                  setShowAddDialog(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit" 
                variant="fuel" 
                className="flex-1"
                disabled={saving || owners.length === 0}
              >
                {saving ? 'Adding...' : 'Add Vehicle'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Vehicle History Dialog */}
      <Dialog open={!!selectedVehicle} onOpenChange={(open) => !open && setSelectedVehicle(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-mono">{selectedVehicle?.registration_number}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <Label className="text-muted-foreground text-xs">Owner</Label>
                <p className="font-medium">{selectedVehicle?.taxi_owners?.owner_name}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Disc Number</Label>
                <p className="font-mono font-medium">{selectedVehicle?.disc_number}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Make/Model</Label>
                <p className="font-medium">
                  {selectedVehicle?.make} {selectedVehicle?.model} {selectedVehicle?.year && `(${selectedVehicle.year})`}
                </p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Status</Label>
                <p className={cn(
                  "font-medium",
                  selectedVehicle?.is_active ? "text-success" : "text-muted-foreground"
                )}>
                  {selectedVehicle?.is_active ? 'Active' : 'Inactive'}
                </p>
              </div>
            </div>
            
            <div>
              <Label className="text-muted-foreground text-xs mb-2 block">
                Recent Fuel Transactions
              </Label>
              {loadingTransactions ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : vehicleTransactions.length > 0 ? (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {vehicleTransactions.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between p-2 bg-muted rounded-lg text-sm">
                      <div>
                        <span className="font-medium">{tx.litres}L</span>
                        <span className="text-muted-foreground ml-2">
                          {new Date(tx.transaction_date).toLocaleDateString()}
                        </span>
                      </div>
                      <span className="font-mono">R{tx.total_amount?.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No transactions yet</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Vehicle Dialog */}
      <Dialog open={!!editVehicle} onOpenChange={(open) => { if (!open) { setEditVehicle(null); resetForm(); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Vehicle</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleEditVehicle} className="space-y-4">
            <div>
              <Label htmlFor="editRegistrationNumber">Registration Number *</Label>
              <Input
                id="editRegistrationNumber"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value.toUpperCase())}
                placeholder="e.g., ND 123 456"
                className="font-mono"
                required
              />
            </div>
            <div>
              <Label htmlFor="editDiscNumber">Disc Number *</Label>
              <Input
                id="editDiscNumber"
                value={discNumber}
                onChange={(e) => setDiscNumber(e.target.value.toUpperCase())}
                placeholder="e.g., KZN 12345"
                className="font-mono"
                required
              />
            </div>
            <div>
              <Label htmlFor="editOwner">Owner *</Label>
              <Select value={ownerId} onValueChange={setOwnerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select owner" />
                </SelectTrigger>
                <SelectContent>
                  {owners.map((owner) => (
                    <SelectItem key={owner.id} value={owner.id}>
                      {owner.owner_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="editMake">Make</Label>
                <Input
                  id="editMake"
                  value={make}
                  onChange={(e) => setMake(e.target.value)}
                  placeholder="e.g., Toyota"
                />
              </div>
              <div>
                <Label htmlFor="editModel">Model</Label>
                <Input
                  id="editModel"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  placeholder="e.g., Quantum"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="editYear">Year</Label>
              <Input
                id="editYear"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="e.g., 2020"
                min="1990"
                max={new Date().getFullYear() + 1}
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                className="flex-1"
                onClick={() => { setEditVehicle(null); resetForm(); }}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="fuel" 
                className="flex-1"
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteVehicle} onOpenChange={(open) => !open && setDeleteVehicle(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Vehicle?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteVehicle?.registration_number}</strong>. 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteVehicle}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default Vehicles;
