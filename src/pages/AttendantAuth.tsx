import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Fuel, Mail, Lock, User, Loader2, Home, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const signupSchema = loginSchema.extend({
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
});

const AttendantAuth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showPendingApproval, setShowPendingApproval] = useState(false);
  
  const { signIn, signUp, user, signOut } = useAuth();
  const { role, loading: roleLoading, isAttendant } = useUserRole();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Check if logged in user has attendant role
  useEffect(() => {
    if (user && !roleLoading) {
      if (isAttendant) {
        // Attendant role confirmed, redirect to fuel scan
        navigate('/attendant-fuel');
      } else if (role === 'admin' || role === 'owner') {
        // Not an attendant, show message and sign out
        toast({
          title: "Access Denied",
          description: "This login is for fuel attendants only. Please use the main sign-in.",
          variant: "destructive",
        });
        signOut();
      } else if (role === null && user) {
        // User exists but has no role - pending admin approval
        setShowPendingApproval(true);
      }
    }
  }, [user, role, roleLoading, isAttendant, navigate, signOut, toast]);

  const validateForm = () => {
    try {
      if (isLogin) {
        loginSchema.parse({ email, password });
      } else {
        signupSchema.parse({ email, password, fullName });
      }
      setErrors({});
      return true;
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.errors.forEach((err) => {
          if (err.path[0]) {
            newErrors[err.path[0] as string] = err.message;
          }
        });
        setErrors(newErrors);
      }
      return false;
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    setLoading(true);
    setShowPendingApproval(false);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          toast({
            title: "Login failed",
            description: error.message === 'Invalid login credentials'
              ? 'Incorrect email or password. Please try again.'
              : error.message,
            variant: "destructive",
          });
        }
        // Role check happens in useEffect
      } else {
        const { error } = await signUp(email, password, fullName);
        if (error) {
          toast({
            title: "Sign up failed",
            description: error.message.includes('already registered')
              ? 'This email is already registered. Please log in instead.'
              : error.message,
            variant: "destructive",
          });
        } else {
          toast({
            title: "Account created!",
            description: "Please wait for an admin to approve your account.",
          });
          setShowPendingApproval(true);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    setShowPendingApproval(false);
    setEmail('');
    setPassword('');
    setFullName('');
  };

  // Show pending approval screen
  if (showPendingApproval && user) {
    return (
      <div className="min-h-screen bg-fuel-dark flex items-center justify-center p-6">
        <div className="max-w-md w-full text-center">
          <div className="flex justify-center mb-6">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/20 border-2 border-primary/40">
              <Clock className="h-10 w-10 text-primary animate-pulse" />
            </div>
          </div>
          
          <h1 className="text-2xl font-bold text-foreground mb-2">
            Pending Approval
          </h1>
          <p className="text-muted-foreground mb-8">
            Your account has been created successfully. Please wait for an administrator to assign you the attendant role before you can start recording fuel transactions.
          </p>
          
          <div className="p-4 rounded-xl bg-sidebar-accent/50 border border-sidebar-border mb-6">
            <p className="text-sm text-muted-foreground">Signed in as</p>
            <p className="font-medium text-foreground">{user.email}</p>
          </div>
          
          <div className="flex flex-col gap-3">
            <Button 
              variant="outline" 
              onClick={handleSignOut}
              className="w-full"
            >
              Sign Out
            </Button>
            <Link to="/" className="w-full">
              <Button variant="ghost" className="w-full">
                <Home className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Loading state while checking role
  if (user && roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-fuel-dark">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 bg-fuel-dark relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-fuel-dark to-transparent" />
        
        <div className="relative z-10 flex flex-col justify-center px-16">
          <div className="flex items-center gap-4 mb-8">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary shadow-lg fuel-glow">
              <Fuel className="h-8 w-8 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-primary">Kwadukuza</h1>
              <p className="text-primary/60">Taxi Association</p>
            </div>
          </div>
          
          <h2 className="text-4xl font-bold text-foreground mb-4" style={{ color: 'hsl(var(--fuel-amber))' }}>
            Fuel Attendant<br />Portal
          </h2>
          <p className="text-lg text-muted-foreground max-w-md">
            Sign in to record fuel transactions. Scan vehicle discs and receipts to capture accurate fuel data.
          </p>
          
          <div className="mt-12 p-6 rounded-xl bg-sidebar-accent/50 border border-sidebar-border max-w-sm">
            <h3 className="font-semibold text-foreground mb-3">How it works:</h3>
            <ol className="space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center">1</span>
                Sign up with your details
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center">2</span>
                Wait for admin approval
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/20 text-primary text-xs flex items-center justify-center">3</span>
                Start scanning & recording
              </li>
            </ol>
          </div>
        </div>
      </div>

      {/* Right side - Auth form */}
      <div className="flex-1 flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden flex items-center justify-center gap-3 mb-8">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary shadow-lg">
              <Fuel className="h-6 w-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-xl">Kwadukuza</h1>
              <p className="text-xs text-muted-foreground">Fuel Attendant</p>
            </div>
          </div>

          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold">
              {isLogin ? 'Attendant Sign In' : 'Attendant Sign Up'}
            </h2>
            <p className="text-muted-foreground mt-1">
              {isLogin
                ? 'Sign in to start recording fuel transactions'
                : 'Create an account to become a fuel attendant'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="pl-10"
                  />
                </div>
                {errors.fullName && (
                  <p className="text-xs text-destructive">{errors.fullName}</p>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password}</p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              variant="fuel"
              size="lg"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {isLogin ? 'Signing in...' : 'Creating account...'}
                </>
              ) : (
                isLogin ? 'Sign In' : 'Create Account'
              )}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setErrors({});
              }}
              className="text-sm text-muted-foreground hover:text-primary transition-colors"
            >
              {isLogin
                ? "Don't have an account? Sign up"
                : 'Already have an account? Sign in'}
            </button>
          </div>

          <div className="mt-8 pt-6 border-t border-border">
            <Link to="/">
              <Button variant="ghost" className="w-full">
                <Home className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AttendantAuth;
