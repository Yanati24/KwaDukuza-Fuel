import { useEffect, useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Badge } from '@/components/ui/badge';
import { Search, UserCog, Shield, Fuel, Car, Loader2, UserPlus, Link2, Trash2 } from 'lucide-react';

type AppRole = 'admin' | 'owner' | 'attendant';

interface UserWithRole {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: AppRole | null;
  role_id: string | null;
  linked_owner_id: string | null;
  linked_owner_name: string | null;
}

interface TaxiOwner {
  id: string;
  owner_name: string;
  email: string | null;
  user_id: string | null;
}

const roleConfig: Record<AppRole, { label: string; icon: React.ReactNode; variant: 'default' | 'secondary' | 'outline' }> = {
  admin: { label: 'Administrator', icon: <Shield className="h-3 w-3" />, variant: 'default' },
  owner: { label: 'Taxi Owner', icon: <Car className="h-3 w-3" />, variant: 'secondary' },
  attendant: { label: 'Fuel Attendant', icon: <Fuel className="h-3 w-3" />, variant: 'outline' },
};

const UserManagement = () => {
  const { toast } = useToast();
  const [users, setUsers] = useState<UserWithRole[]>([]);
  const [taxiOwners, setTaxiOwners] = useState<TaxiOwner[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Role change dialog
  const [selectedUser, setSelectedUser] = useState<UserWithRole | null>(null);
  const [newRole, setNewRole] = useState<AppRole | ''>('');
  const [selectedOwnerId, setSelectedOwnerId] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  
  // Add user dialog
  const [addUserDialogOpen, setAddUserDialogOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserFullName, setNewUserFullName] = useState('');
  const [newUserRole, setNewUserRole] = useState<AppRole | ''>('');
  const [newUserOwnerId, setNewUserOwnerId] = useState<string>('');
  const [creatingUser, setCreatingUser] = useState(false);

  // Delete user dialog
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<UserWithRole | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch all profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id, full_name, email, phone')
        .order('full_name');

      if (profilesError) throw profilesError;

      // Fetch all roles
      const { data: roles, error: rolesError } = await supabase
        .from('user_roles')
        .select('id, user_id, role');

      if (rolesError) throw rolesError;

      // Fetch all taxi owners
      const { data: owners, error: ownersError } = await supabase
        .from('taxi_owners')
        .select('id, owner_name, email, user_id')
        .order('owner_name');

      if (ownersError) throw ownersError;

      setTaxiOwners(owners || []);

      // Merge profiles with roles and linked owners
      const usersWithRoles: UserWithRole[] = (profiles || []).map(profile => {
        const userRole = roles?.find(r => r.user_id === profile.user_id);
        const linkedOwner = owners?.find(o => o.user_id === profile.user_id);
        return {
          ...profile,
          role: userRole?.role as AppRole | null,
          role_id: userRole?.id || null,
          linked_owner_id: linkedOwner?.id || null,
          linked_owner_name: linkedOwner?.owner_name || null,
        };
      });

      setUsers(usersWithRoles);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: 'Error',
        description: 'Failed to load users',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRoleChange = (user: UserWithRole) => {
    setSelectedUser(user);
    setNewRole(user.role || '');
    setSelectedOwnerId(user.linked_owner_id || '');
    setDialogOpen(true);
  };

  const saveRoleChange = async () => {
    if (!selectedUser || !newRole) return;

    setSaving(true);
    try {
      // Update or insert role
      if (selectedUser.role_id) {
        const { error } = await supabase
          .from('user_roles')
          .update({ role: newRole })
          .eq('id', selectedUser.role_id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('user_roles')
          .insert({ user_id: selectedUser.user_id, role: newRole });
        if (error) throw error;
      }

      // Handle owner linking for owner role
      if (newRole === 'owner') {
        // Unlink any previous owner association
        if (selectedUser.linked_owner_id && selectedUser.linked_owner_id !== selectedOwnerId) {
          await supabase
            .from('taxi_owners')
            .update({ user_id: null })
            .eq('id', selectedUser.linked_owner_id);
        }
        
        // Link to new owner if selected
        if (selectedOwnerId) {
          const { error: ownerError } = await supabase
            .from('taxi_owners')
            .update({ user_id: selectedUser.user_id })
            .eq('id', selectedOwnerId);
          if (ownerError) throw ownerError;
        }
      } else {
        // If not owner role, unlink from any taxi owner
        if (selectedUser.linked_owner_id) {
          await supabase
            .from('taxi_owners')
            .update({ user_id: null })
            .eq('id', selectedUser.linked_owner_id);
        }
      }

      toast({
        title: 'Role Updated',
        description: `${selectedUser.full_name}'s role has been updated to ${roleConfig[newRole].label}`,
      });

      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating role:', error);
      toast({
        title: 'Error',
        description: 'Failed to update user role',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const removeRole = async () => {
    if (!selectedUser || !selectedUser.role_id) return;

    setSaving(true);
    try {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('id', selectedUser.role_id);

      if (error) throw error;

      // Also unlink from taxi owner if applicable
      if (selectedUser.linked_owner_id) {
        await supabase
          .from('taxi_owners')
          .update({ user_id: null })
          .eq('id', selectedUser.linked_owner_id);
      }

      toast({
        title: 'Role Removed',
        description: `${selectedUser.full_name}'s role has been removed`,
      });

      setDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error removing role:', error);
      toast({
        title: 'Error',
        description: 'Failed to remove user role',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const createUser = async () => {
    if (!newUserEmail || !newUserPassword || !newUserFullName) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    if (newUserPassword.length < 6) {
      toast({
        title: 'Validation Error',
        description: 'Password must be at least 6 characters',
        variant: 'destructive',
      });
      return;
    }

    setCreatingUser(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      
      const response = await supabase.functions.invoke('admin-create-user', {
        body: {
          email: newUserEmail,
          password: newUserPassword,
          fullName: newUserFullName,
          role: newUserRole || undefined,
          ownerId: newUserOwnerId || undefined,
        },
      });

      if (response.error) {
        throw new Error(response.error.message || 'Failed to create user');
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast({
        title: 'User Created',
        description: `${newUserFullName} has been created successfully`,
      });

      // Reset form
      setAddUserDialogOpen(false);
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserFullName('');
      setNewUserRole('');
      setNewUserOwnerId('');
      
      fetchData();
    } catch (error: any) {
      console.error('Error creating user:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to create user',
        variant: 'destructive',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  const deleteUser = async () => {
    if (!userToDelete) return;

    setDeleting(true);
    try {
      const response = await supabase.functions.invoke('admin-delete-user', {
        body: { userId: userToDelete.user_id },
      });

      if (response.error) {
        throw new Error(response.error.message || 'Failed to delete user');
      }

      if (response.data?.error) {
        throw new Error(response.data.error);
      }

      toast({
        title: 'User Deleted',
        description: `${userToDelete.full_name} has been removed from the system`,
      });

      setDeleteDialogOpen(false);
      setUserToDelete(null);
      fetchData();
    } catch (error: any) {
      console.error('Error deleting user:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete user',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteClick = (user: UserWithRole) => {
    setUserToDelete(user);
    setDeleteDialogOpen(true);
  };

  const filteredUsers = users.filter(user =>
    user.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(searchQuery.toLowerCase())
  );


  // Get unlinked owners (not linked to any user)
  const unlinkedOwners = taxiOwners.filter(o => !o.user_id);
  
  // Get available owners for linking (unlinked or linked to selected user)
  const availableOwnersForRole = taxiOwners.filter(
    o => !o.user_id || o.id === selectedUser?.linked_owner_id
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <UserCog className="h-8 w-8 text-primary" />
              User Management
            </h1>
            <p className="text-muted-foreground">
              Manage user roles, permissions, and owner links
            </p>
          </div>
          <Button onClick={() => setAddUserDialogOpen(true)} className="gap-2">
            <UserPlus className="h-4 w-4" />
            Add User
          </Button>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Role Legend */}
        <div className="flex flex-wrap gap-4">
          {Object.entries(roleConfig).map(([role, config]) => (
            <div key={role} className="flex items-center gap-2 text-sm text-muted-foreground">
              <Badge variant={config.variant} className="gap-1">
                {config.icon}
                {config.label}
              </Badge>
            </div>
          ))}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline" className="text-muted-foreground">
              No Role
            </Badge>
          </div>
        </div>

        {/* Users Table */}
        <div className="glass-card rounded-xl overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Linked Owner</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                      {searchQuery ? 'No users found matching your search' : 'No users found'}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.full_name}</TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        {user.role ? (
                          <Badge variant={roleConfig[user.role].variant} className="gap-1">
                            {roleConfig[user.role].icon}
                            {roleConfig[user.role].label}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-muted-foreground">
                            No Role
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {user.linked_owner_name ? (
                          <div className="flex items-center gap-1 text-sm">
                            <Link2 className="h-3 w-3 text-primary" />
                            {user.linked_owner_name}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRoleChange(user)}
                          >
                            {user.role ? 'Manage' : 'Assign Role'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteClick(user)}
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </div>
      </div>

      {/* Role Change Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedUser?.role ? 'Manage User' : 'Assign User Role'}
            </DialogTitle>
            <DialogDescription>
              {selectedUser && (
                <>
                  Configure role and owner link for <strong>{selectedUser.full_name}</strong>
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={newRole} onValueChange={(value) => setNewRole(value as AppRole)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">
                    <div className="flex items-center gap-2">
                      <Shield className="h-4 w-4" />
                      Administrator
                    </div>
                  </SelectItem>
                  <SelectItem value="owner">
                    <div className="flex items-center gap-2">
                      <Car className="h-4 w-4" />
                      Taxi Owner
                    </div>
                  </SelectItem>
                  <SelectItem value="attendant">
                    <div className="flex items-center gap-2">
                      <Fuel className="h-4 w-4" />
                      Fuel Attendant
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newRole === 'owner' && (
              <div className="space-y-2">
                <Label>Link to Taxi Owner Record</Label>
                <Select value={selectedOwnerId} onValueChange={setSelectedOwnerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an owner to link" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No link</SelectItem>
                    {availableOwnersForRole.map((owner) => (
                      <SelectItem key={owner.id} value={owner.id}>
                        {owner.owner_name} {owner.email && `(${owner.email})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Linking allows this user to view their fleet's fuel data
                </p>
              </div>
            )}
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            {selectedUser?.role && (
              <Button
                variant="destructive"
                onClick={removeRole}
                disabled={saving}
                className="sm:mr-auto"
              >
                Remove Role
              </Button>
            )}
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={saveRoleChange} disabled={saving || !newRole}>
              {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add User Dialog */}
      <Dialog open={addUserDialogOpen} onOpenChange={setAddUserDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5" />
              Add New User
            </DialogTitle>
            <DialogDescription>
              Create a new user account with role assignment
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name *</Label>
              <Input
                id="fullName"
                value={newUserFullName}
                onChange={(e) => setNewUserFullName(e.target.value)}
                placeholder="Enter full name"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
                placeholder="Enter email address"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password *</Label>
              <Input
                id="password"
                type="password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
                placeholder="Enter password (min 6 characters)"
              />
            </div>

            <div className="space-y-2">
              <Label>Role (Optional)</Label>
              <Select value={newUserRole} onValueChange={(value) => setNewUserRole(value as AppRole)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Administrator</SelectItem>
                  <SelectItem value="owner">Taxi Owner</SelectItem>
                  <SelectItem value="attendant">Fuel Attendant</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {newUserRole === 'owner' && unlinkedOwners.length > 0 && (
              <div className="space-y-2">
                <Label>Link to Taxi Owner (Optional)</Label>
                <Select value={newUserOwnerId} onValueChange={setNewUserOwnerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an owner to link" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No link</SelectItem>
                    {unlinkedOwners.map((owner) => (
                      <SelectItem key={owner.id} value={owner.id}>
                        {owner.owner_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddUserDialogOpen(false)} disabled={creatingUser}>
              Cancel
            </Button>
            <Button onClick={createUser} disabled={creatingUser || !newUserEmail || !newUserPassword || !newUserFullName}>
              {creatingUser && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Create User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{userToDelete?.full_name}</strong>? 
              This action cannot be undone and will permanently remove the user account, 
              their role, and any associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={deleteUser}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Delete User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DashboardLayout>
  );
};

export default UserManagement;
