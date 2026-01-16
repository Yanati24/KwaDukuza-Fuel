import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Settings as SettingsIcon, User, DollarSign, Save } from 'lucide-react';

const Settings = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rebateRate, setRebateRate] = useState('1.00');
  const [profile, setProfile] = useState({ full_name: '', phone: '' });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, [user]);

  const fetchSettings = async () => {
    // Fetch rebate settings
    const { data: rebateData } = await supabase
      .from('rebate_settings')
      .select('rebate_per_litre')
      .order('effective_from', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (rebateData) {
      setRebateRate(rebateData.rebate_per_litre.toString());
    }

    // Fetch profile
    if (user) {
      const { data: profileData } = await supabase
        .from('profiles')
        .select('full_name, phone')
        .eq('user_id', user.id)
        .maybeSingle();

      if (profileData) {
        setProfile({
          full_name: profileData.full_name || '',
          phone: profileData.phone || '',
        });
      }
    }
  };

  const saveProfile = async () => {
    if (!user) return;
    setLoading(true);

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: profile.full_name,
        phone: profile.phone,
      })
      .eq('user_id', user.id);

    setLoading(false);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to update profile",
        variant: "destructive",
      });
    } else {
      toast({
        title: "Profile updated",
        description: "Your profile has been saved successfully",
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Settings</h1>
          <p className="text-muted-foreground">
            Manage your account and system settings
          </p>
        </div>

        {/* Profile Settings */}
        <div className="glass-card rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <User className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-bold">Profile Settings</h2>
              <p className="text-sm text-muted-foreground">Update your personal information</p>
            </div>
          </div>

          <div className="grid gap-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                value={user?.email || ''}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground mt-1">Email cannot be changed</p>
            </div>
            <div>
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                value={profile.full_name}
                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                placeholder="Enter your full name"
              />
            </div>
            <div>
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="Enter your phone number"
              />
            </div>
          </div>

          <Button onClick={saveProfile} disabled={loading} className="gap-2">
            <Save className="h-4 w-4" />
            {loading ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>

        {/* Rebate Settings (Admin Only) */}
        <div className="glass-card rounded-xl p-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-success/10 flex items-center justify-center">
              <DollarSign className="h-5 w-5 text-success" />
            </div>
            <div>
              <h2 className="font-bold">Rebate Settings</h2>
              <p className="text-sm text-muted-foreground">Configure rebate rates (Admin only)</p>
            </div>
          </div>

          <div>
            <Label htmlFor="rebateRate">Rebate per Litre (R)</Label>
            <div className="flex gap-3 mt-2">
              <Input
                id="rebateRate"
                type="number"
                step="0.01"
                value={rebateRate}
                onChange={(e) => setRebateRate(e.target.value)}
                className="font-mono text-lg"
                disabled
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Current rebate rate: R{rebateRate} per litre
            </p>
          </div>
        </div>

        {/* System Info */}
        <div className="glass-card rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center">
              <SettingsIcon className="h-5 w-5 text-muted-foreground" />
            </div>
            <div>
              <h2 className="font-bold">System Information</h2>
              <p className="text-sm text-muted-foreground">Kwadukuza Taxi Association</p>
            </div>
          </div>

          <div className="grid gap-2 text-sm">
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Association</span>
              <span className="font-medium">Kwadukuza/Stanger</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Total Members</span>
              <span className="font-mono font-medium">44</span>
            </div>
            <div className="flex justify-between py-2 border-b border-border">
              <span className="text-muted-foreground">Fleet Size</span>
              <span className="font-mono font-medium">254+</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-muted-foreground">Distribution Period</span>
              <span className="font-medium">Every 6 months</span>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Settings;
