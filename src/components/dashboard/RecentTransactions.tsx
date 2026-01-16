import { Fuel, Clock, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Transaction {
  id: string;
  vehicleReg: string;
  litres: number;
  amount: number;
  time: string;
  verified: boolean;
}

interface RecentTransactionsProps {
  transactions: Transaction[];
}

export const RecentTransactions = ({ transactions }: RecentTransactionsProps) => {
  return (
    <div className="glass-card rounded-xl p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-lg font-bold">Recent Transactions</h2>
        <span className="text-xs text-muted-foreground">Today</span>
      </div>
      
      <div className="space-y-3">
        {transactions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Fuel className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No transactions yet</p>
          </div>
        ) : (
          transactions.map((tx, index) => (
            <div
              key={tx.id}
              className={cn(
                "flex items-center gap-4 p-4 rounded-xl bg-muted/50 transition-all hover:bg-muted",
                "animate-fade-in"
              )}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Fuel className="h-5 w-5 text-primary" />
              </div>
              
              <div className="flex-1 min-w-0">
                <p className="font-mono font-semibold text-sm">{tx.vehicleReg}</p>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {tx.time}
                </div>
              </div>
              
              <div className="text-right">
                <p className="font-mono font-bold text-sm">{tx.litres}L</p>
                <p className="text-xs text-muted-foreground">R{tx.amount.toFixed(2)}</p>
              </div>
              
              {tx.verified && (
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-success/10">
                  <Check className="h-3 w-3 text-success" />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
