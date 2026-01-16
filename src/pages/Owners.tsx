import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Users, Search, Plus, Car, Phone, Mail, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

const Owners = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [owners, setOwners] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [saving, setSaving] = useState(false);
  const [selectedOwner, setSelectedOwner] = useState<any>(null);
  
  // Form state
  const [ownerName, setOwnerName] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    fetchOwners();
  }, []);

  const fetchOwners = async () => {
    const { data, error } = await supabase
      .from('taxi_owners')
      .select(`
        *,
        vehicles (id, registration_number)
      `)
      .order('owner_name');

    if (!error && data) {
      setOwners(data);
    }
    setLoading(false);
  };

  const handleAddOwner = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!ownerName.trim()) {
      toast({
        title: "Name required",
        description: "Please enter the owner's name",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    
    try {
      const { error } = await supabase.from('taxi_owners').insert({
        owner_name: ownerName.trim(),
        contact_number: contactNumber.trim() || null,
        email: email.trim() || null,
        address: address.trim() || null,
        user_id: user?.id,
      });

      if (error) throw error;

      toast({
        title: "Owner added",
        description: `${ownerName} has been added successfully`,
      });

      // Reset form and close dialog
      setOwnerName('');
      setContactNumber('');
      setEmail('');
      setAddress('');
      setShowAddDialog(false);
      fetchOwners();
    } catch (error: any) {
      toast({
        title: "Error adding owner",
        description: error.message || "Failed to add owner",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const filteredOwners = owners.filter(o =>
    o.owner_name?.toLowerCase().includes(search.toLowerCase()) ||
    o.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Taxi Owners</h1>
            <p className="text-muted-foreground">
              Manage association members ({owners.length} total)
            </p>
          </div>
          <Button variant="fuel" className="gap-2" onClick={() => setShowAddDialog(true)}>
            <Plus className="h-4 w-4" />
            Add Owner
          </Button>
        </div>

        {/* Search */}
        <div className="glass-card rounded-xl p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search owners by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Owners Grid */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">
            Loading owners...
          </div>
        ) : filteredOwners.length === 0 ? (
          <div className="glass-card rounded-xl p-12 text-center">
            <Users className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-bold text-lg mb-1">No owners found</h3>
            <p className="text-sm text-muted-foreground">
              {search ? 'Try a different search term' : 'Add owners to get started'}
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredOwners.map((owner, index) => (
              <div
                key={owner.id}
                className={cn(
                  "glass-card rounded-xl p-5 hover:scale-[1.02] transition-all cursor-pointer",
                  "animate-fade-in"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-start gap-4 mb-4">
                  <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
                    {owner.owner_name?.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-lg truncate">{owner.owner_name}</h3>
                    <div className="flex items-center gap-2 text-sm">
                      <Car className="h-4 w-4 text-primary" />
                      <span className="font-mono font-bold text-primary">
                        {owner.vehicles?.length || 0}
                      </span>
                      <span className="text-muted-foreground">vehicles</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2 pt-3 border-t border-border">
                  {owner.contact_number && (
                    <div className="flex items-center gap-2 text-sm">
                      <Phone className="h-4 w-4 text-muted-foreground" />
                      <span>{owner.contact_number}</span>
                    </div>
                  )}
                  {owner.email && (
                    <div className="flex items-center gap-2 text-sm truncate">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="truncate">{owner.email}</span>
                    </div>
                  )}
                </div>

                {/* Vehicle chips */}
                {owner.vehicles && owner.vehicles.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-4">
                    {owner.vehicles.slice(0, 3).map((v: any) => (
                      <span 
                        key={v.id} 
                        className="text-xs font-mono bg-muted px-2 py-1 rounded"
                      >
                        {v.registration_number}
                      </span>
                    ))}
                    {owner.vehicles.length > 3 && (
                      <span className="text-xs text-muted-foreground px-2 py-1">
                        +{owner.vehicles.length - 3} more
                      </span>
                    )}
                  </div>
                )}

                <Button 
                  variant="outline" 
                  size="sm" 
                  className="w-full mt-4"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedOwner(owner);
                  }}
                >
                  View Details
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Owner Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Owner</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddOwner} className="space-y-4">
            <div>
              <Label htmlFor="ownerName">Owner Name *</Label>
              <Input
                id="ownerName"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="Full name"
                required
              />
            </div>
            <div>
              <Label htmlFor="contactNumber">Contact Number</Label>
              <Input
                id="contactNumber"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="e.g., 082 123 4567"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>
            <div>
              <Label htmlFor="address">Address</Label>
              <Input
                id="address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Physical address"
              />
            </div>
            <div className="flex gap-3 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowAddDialog(false)}
              >
                Cancel
              </Button>
              <Button 
                type="submit" 
                variant="fuel" 
                className="flex-1"
                disabled={saving}
              >
                {saving ? 'Adding...' : 'Add Owner'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Owner Details Dialog */}
      <Dialog open={!!selectedOwner} onOpenChange={(open) => !open && setSelectedOwner(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{selectedOwner?.owner_name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              {selectedOwner?.contact_number && (
                <div>
                  <Label className="text-muted-foreground text-xs">Contact</Label>
                  <p className="font-medium">{selectedOwner.contact_number}</p>
                </div>
              )}
              {selectedOwner?.email && (
                <div>
                  <Label className="text-muted-foreground text-xs">Email</Label>
                  <p className="font-medium truncate">{selectedOwner.email}</p>
                </div>
              )}
              {selectedOwner?.address && (
                <div className="col-span-2">
                  <Label className="text-muted-foreground text-xs">Address</Label>
                  <p className="font-medium">{selectedOwner.address}</p>
                </div>
              )}
            </div>
            
            <div>
              <Label className="text-muted-foreground text-xs mb-2 block">
                Vehicles ({selectedOwner?.vehicles?.length || 0})
              </Label>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {selectedOwner?.vehicles?.map((v: any) => (
                  <div key={v.id} className="flex items-center gap-3 p-2 bg-muted rounded-lg">
                    <Car className="h-4 w-4 text-primary" />
                    <span className="font-mono font-medium">{v.registration_number}</span>
                  </div>
                ))}
                {(!selectedOwner?.vehicles || selectedOwner.vehicles.length === 0) && (
                  <p className="text-sm text-muted-foreground">No vehicles registered</p>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
};

export default Owners;
