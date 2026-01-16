import { useState } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  AlertTriangle, 
  Shield,
  Brain,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import { format } from 'date-fns';

interface Anomaly {
  type: string;
  severity: string;
  vehicle_id: string;
  registration: string;
  owner: string;
  transaction_date: string;
  litres?: number;
  expected_range?: { min: string; max: string };
  average?: string;
  z_score?: string;
  fill_count?: number;
  total_litres?: number;
  message: string;
}

interface AnalysisResult {
  success: boolean;
  anomalies: Anomaly[];
  summary: string;
  vehicle_count: number;
  transaction_count: number;
  analysis_period: { from: string; to: string };
}

const AnomalyDetection = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);

  const runAnalysis = async () => {
    setLoading(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('analyze-consumption', {
        body: { analysis_type: 'full' }
      });

      if (error) throw error;

      setResult(data);
      toast({
        title: "Analysis Complete",
        description: `Found ${data.anomalies?.length || 0} potential anomalies`,
      });
    } catch (error: any) {
      console.error('Analysis error:', error);
      toast({
        title: "Analysis Failed",
        description: error.message || "Could not complete analysis",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'critical': return 'bg-destructive/10 text-destructive border-destructive/20';
      case 'warning': return 'bg-warning/10 text-warning border-warning/20';
      default: return 'bg-muted text-muted-foreground border-border';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'HIGH_CONSUMPTION':
      case 'EXCESSIVE_DAILY':
        return <AlertTriangle className="h-5 w-5" />;
      case 'MULTIPLE_FILLS':
        return <Clock className="h-5 w-5" />;
      case 'LOW_CONSUMPTION':
        return <XCircle className="h-5 w-5" />;
      default:
        return <AlertTriangle className="h-5 w-5" />;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Brain className="h-8 w-8 text-primary" />
              AI Anomaly Detection
            </h1>
            <p className="text-muted-foreground">
              Detect suspicious consumption patterns and potential fraud
            </p>
          </div>
          <Button 
            variant="fuel" 
            onClick={runAnalysis} 
            disabled={loading}
            className="gap-2"
          >
            {loading ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Shield className="h-4 w-4" />
                Run Analysis
              </>
            )}
          </Button>
        </div>

        {/* Info Banner */}
        {!result && !loading && (
          <div className="glass-card rounded-xl p-8 text-center">
            <Brain className="h-16 w-16 text-primary/50 mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">AI-Powered Fraud Detection</h2>
            <p className="text-muted-foreground max-w-lg mx-auto mb-6">
              Our AI analyzes 3 months of transaction data to identify unusual consumption patterns, 
              multiple fills, and statistically abnormal fuel usage that may indicate fraud or vehicle issues.
            </p>
            <Button variant="fuel" onClick={runAnalysis} size="lg" className="gap-2">
              <Shield className="h-5 w-5" />
              Start Analysis
            </Button>
          </div>
        )}

        {/* Analysis Results */}
        {result && (
          <>
            {/* Summary Stats */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="glass-card rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Brain className="h-6 w-6 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Vehicles Analyzed</p>
                    <p className="text-2xl font-bold font-mono">{result.vehicle_count}</p>
                  </div>
                </div>
              </div>
              <div className="glass-card rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-accent/10 flex items-center justify-center">
                    <RefreshCw className="h-6 w-6 text-accent" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Transactions</p>
                    <p className="text-2xl font-bold font-mono">{result.transaction_count}</p>
                  </div>
                </div>
              </div>
              <div className="glass-card rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${
                    result.anomalies.length > 0 ? 'bg-destructive/10' : 'bg-success/10'
                  }`}>
                    {result.anomalies.length > 0 ? (
                      <AlertTriangle className="h-6 w-6 text-destructive" />
                    ) : (
                      <CheckCircle className="h-6 w-6 text-success" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Anomalies Found</p>
                    <p className="text-2xl font-bold font-mono">{result.anomalies.length}</p>
                  </div>
                </div>
              </div>
              <div className="glass-card rounded-xl p-6">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-xl bg-warning/10 flex items-center justify-center">
                    <Clock className="h-6 w-6 text-warning" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Analysis Period</p>
                    <p className="text-lg font-medium">
                      {result.analysis_period?.from?.slice(5, 10)} - {result.analysis_period?.to?.slice(5, 10)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* AI Summary */}
            {result.summary && (
              <div className="glass-card rounded-xl p-6 border-l-4 border-l-primary">
                <div className="flex items-start gap-4">
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Brain className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-bold mb-2">AI Analysis Summary</h3>
                    <p className="text-muted-foreground whitespace-pre-wrap">{result.summary}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Anomalies List */}
            {result.anomalies.length > 0 ? (
              <div className="space-y-4">
                <h3 className="text-lg font-bold">Detected Anomalies</h3>
                <div className="space-y-3">
                  {result.anomalies.map((anomaly, index) => (
                    <div 
                      key={index}
                      className={`glass-card rounded-xl p-5 border ${getSeverityColor(anomaly.severity)}`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                        <div className={`p-3 rounded-lg ${
                          anomaly.severity === 'critical' ? 'bg-destructive/20' : 'bg-warning/20'
                        }`}>
                          {getTypeIcon(anomaly.type)}
                        </div>
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className={`px-2 py-0.5 rounded text-xs font-medium uppercase ${
                              anomaly.severity === 'critical' 
                                ? 'bg-destructive text-destructive-foreground' 
                                : 'bg-warning text-warning-foreground'
                            }`}>
                              {anomaly.severity}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-muted text-xs font-mono">
                              {anomaly.type.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="font-medium mb-1">{anomaly.message}</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                            <span>Vehicle: <span className="font-mono text-foreground">{anomaly.registration}</span></span>
                            <span>Owner: <span className="text-foreground">{anomaly.owner}</span></span>
                            <span>Date: <span className="text-foreground">{format(new Date(anomaly.transaction_date), 'dd MMM yyyy')}</span></span>
                          </div>
                          {anomaly.expected_range && (
                            <p className="text-sm text-muted-foreground mt-2">
                              Expected range: {anomaly.expected_range.min}L - {anomaly.expected_range.max}L 
                              (avg: {anomaly.average}L)
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="glass-card rounded-xl p-12 text-center">
                <CheckCircle className="h-16 w-16 text-success mx-auto mb-4" />
                <h2 className="text-xl font-bold mb-2">No Anomalies Detected</h2>
                <p className="text-muted-foreground">
                  All consumption patterns appear normal for the analyzed period.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AnomalyDetection;
