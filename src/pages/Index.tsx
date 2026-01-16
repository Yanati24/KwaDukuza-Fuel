import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Fuel, ArrowRight, Car, TrendingUp, Shield, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      navigate('/dashboard');
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-fuel-dark text-foreground overflow-hidden">
      {/* Hero Section */}
      <div className="relative">
        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-accent/10" />
        <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-gradient-to-t from-fuel-dark to-transparent" />
        
        {/* Content */}
        <div className="relative max-w-6xl mx-auto px-6 py-24 lg:py-32">
          {/* Nav */}
          <nav className="flex items-center justify-between mb-20">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary shadow-lg fuel-glow">
                <Fuel className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="font-bold text-lg" style={{ color: 'hsl(var(--fuel-amber))' }}>Kwadukuza</h1>
                <p className="text-xs text-muted-foreground">Taxi Association</p>
              </div>
            </div>
            <Link to="/auth">
              <Button variant="fuel">
                Sign In
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
          </nav>

          {/* Hero content */}
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium mb-6">
              <Shield className="h-4 w-4" />
              Trusted by 44 members • 254+ vehicles
            </div>
            
            <h1 className="text-5xl lg:text-7xl font-bold mb-6 leading-tight">
              <span style={{ color: 'hsl(var(--fuel-amber))' }}>Fuel Management</span>
              <br />
              <span className="text-foreground" style={{ color: 'hsl(220, 10%, 90%)' }}>Made Simple</span>
            </h1>
            
            <p className="text-xl text-muted-foreground max-w-xl mb-10">
              Track every litre. Maximize your rebates. The complete fuel management system for Kwadukuza Taxi Association.
            </p>

            <div className="flex flex-col sm:flex-row gap-4">
              <Link to="/auth">
                <Button variant="fuel" size="xl" className="w-full sm:w-auto">
                  Get Started
                  <ArrowRight className="h-5 w-5 ml-2" />
                </Button>
              </Link>
              <Link to="/attendant-auth">
                <Button variant="outline" size="xl" className="w-full sm:w-auto border-2 border-primary/50 hover:bg-primary/10" style={{ color: 'hsl(var(--fuel-amber))' }}>
                  <Fuel className="h-5 w-5 mr-2" />
                  Fuel Attendant
                </Button>
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid sm:grid-cols-3 gap-6 mt-20">
            <div className="p-6 rounded-2xl bg-sidebar-accent/50 border border-sidebar-border backdrop-blur-sm">
              <Fuel className="h-8 w-8 text-primary mb-4" />
              <p className="text-3xl font-mono font-bold text-primary mb-1">R1.00</p>
              <p className="text-sm text-muted-foreground">Rebate per litre</p>
            </div>
            <div className="p-6 rounded-2xl bg-sidebar-accent/50 border border-sidebar-border backdrop-blur-sm">
              <Car className="h-8 w-8 text-primary mb-4" />
              <p className="text-3xl font-mono font-bold" style={{ color: 'hsl(var(--fuel-amber))' }}>254+</p>
              <p className="text-sm text-muted-foreground">Registered vehicles</p>
            </div>
            <div className="p-6 rounded-2xl bg-sidebar-accent/50 border border-sidebar-border backdrop-blur-sm">
              <TrendingUp className="h-8 w-8 text-success mb-4" />
              <p className="text-3xl font-mono font-bold text-success">6 mo</p>
              <p className="text-sm text-muted-foreground">Distribution cycle</p>
            </div>
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-6xl mx-auto px-6 py-24">
        <h2 className="text-3xl font-bold text-center mb-12" style={{ color: 'hsl(220, 10%, 90%)' }}>
          Everything you need to manage fuel
        </h2>
        
        <div className="grid md:grid-cols-3 gap-6">
          <div className="p-8 rounded-2xl bg-gradient-to-br from-card to-muted/10 border border-border">
            <div className="h-14 w-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
              <Fuel className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-xl font-bold mb-3" style={{ color: 'hsl(220, 10%, 90%)' }}>Real-time Tracking</h3>
            <p className="text-muted-foreground">
              Track every fuel transaction as it happens. Scan vehicle discs and meter readings for accuracy.
            </p>
          </div>
          
          <div className="p-8 rounded-2xl bg-gradient-to-br from-card to-muted/10 border border-border">
            <div className="h-14 w-14 rounded-xl bg-success/10 flex items-center justify-center mb-6">
              <TrendingUp className="h-7 w-7 text-success" />
            </div>
            <h3 className="text-xl font-bold mb-3" style={{ color: 'hsl(220, 10%, 90%)' }}>Automatic Rebates</h3>
            <p className="text-muted-foreground">
              Rebates calculated automatically at R1.00 per litre. View your savings in real-time.
            </p>
          </div>
          
          <div className="p-8 rounded-2xl bg-gradient-to-br from-card to-muted/10 border border-border">
            <div className="h-14 w-14 rounded-xl bg-accent/10 flex items-center justify-center mb-6">
              <Shield className="h-7 w-7 text-accent" />
            </div>
            <h3 className="text-xl font-bold mb-3" style={{ color: 'hsl(220, 10%, 90%)' }}>Verified Accuracy</h3>
            <p className="text-muted-foreground">
              Disc scanning and meter verification ensure every transaction is accurate and accounted for.
            </p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-sidebar-border py-8">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Fuel className="h-5 w-5 text-primary" />
            <span className="font-bold" style={{ color: 'hsl(var(--fuel-amber))' }}>Kwadukuza Taxi Association</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2024 All rights reserved
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
