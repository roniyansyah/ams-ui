'use client';

import React, { useEffect } from 'react';
import { GlassCard, GlassCardContent, GlassCardHeader, GlassCardTitle, GlassCardDescription } from '@/components/ui/glass-card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useFinanceStore } from '@/store/useFinanceStore';
import { cn } from '@/lib/utils';
import { ArrowRightLeft, RefreshCw } from 'lucide-react';
import { PaginationControls } from '@/components/ui/pagination-controls';

export default function FinanceTransactions() {
  const { transactions, isLoading, fetchTransactions } = useFinanceStore();
  const [page, setPage] = React.useState(1);
  const perPage = 10;

  useEffect(() => {
    if (transactions.length === 0) {
      void fetchTransactions();
    }
  }, [fetchTransactions, transactions.length]);

  const paginatedTransactions = transactions.slice((page - 1) * perPage, page * perPage);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
  };

  return (
    <div>
      <GlassCard className="overflow-hidden">
        <GlassCardHeader className="flex flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg border border-border bg-muted text-foreground">
              <ArrowRightLeft className="h-5 w-5" />
            </div>
            <div>
              <GlassCardTitle>Recent Transactions</GlassCardTitle>
              <GlassCardDescription>
                A list of all recent financial transactions.
              </GlassCardDescription>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchTransactions()} disabled={isLoading} className="min-h-10">
            <RefreshCw className={cn('h-4 w-4 mr-1.5', isLoading && 'animate-spin')} /> Refresh
          </Button>
        </GlassCardHeader>
        <GlassCardContent>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <Table>
              <TableHeader className="bg-muted">
                <TableRow className="border-border hover:bg-muted">
                  <TableHead className="text-muted-foreground">Date</TableHead>
                  <TableHead className="text-muted-foreground">Ref</TableHead>
                  <TableHead className="text-muted-foreground">Type</TableHead>
                  <TableHead className="text-muted-foreground">Category</TableHead>
                  <TableHead className="text-muted-foreground">Description</TableHead>
                  <TableHead className="text-right text-muted-foreground">Amount</TableHead>
                  <TableHead className="text-muted-foreground">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow className="border-border hover:bg-muted">
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Loading...</TableCell>
                  </TableRow>
                ) : transactions.length === 0 ? (
                  <TableRow className="border-border hover:bg-muted">
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No transactions found.</TableCell>
                  </TableRow>
                ) : (
                  paginatedTransactions.map((trx) => (
                    <TableRow key={trx.id} className="border-border hover:bg-muted transition-colors">
                      <TableCell>{formatDate(trx.transaction_date)}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">{trx.reference_number}</TableCell>
                      <TableCell>
                        <span className={cn(
                          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border",
                          trx.type === 'income' ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" : "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                        )}>
                          {trx.type.toUpperCase()}
                        </span>
                      </TableCell>
                      <TableCell>{trx.category}</TableCell>
                      <TableCell>{trx.description}</TableCell>
                      <TableCell className={cn("text-right font-medium", trx.type === 'income' ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                        {trx.type === 'income' ? '+' : '-'}{formatCurrency(trx.amount)}
                      </TableCell>
                      <TableCell>
                        <span className="capitalize text-xs text-muted-foreground">{trx.status}</span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            currentPage={page}
            lastPage={Math.ceil(transactions.length / perPage) || 1}
            total={transactions.length}
            from={transactions.length > 0 ? (page - 1) * perPage + 1 : 0}
            to={transactions.length > 0 ? Math.min(page * perPage, transactions.length) : 0}
            onPageChange={setPage}
            itemLabel="transactions"
            isLoading={isLoading}
          />
        </GlassCardContent>
      </GlassCard>
    </div>
  );
}
