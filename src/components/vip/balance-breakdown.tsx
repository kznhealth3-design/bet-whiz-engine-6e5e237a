import { useQuery } from "@tanstack/react-query";
import { useApp } from "@/lib/store";
import { supabase } from "@/integrations/supabase/client";
import { frozenWithdrawalBalance } from "@/lib/frozen-balance";
import { money } from "@/lib/sports";

export function BalanceBreakdown() {
  const { user, balance, bonus } = useApp();
  const { data, isError } = useQuery({
    queryKey: ["frozen-withdrawals", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase.from("withdrawal_requests")
        .select("amount,status").eq("user_id", user.id).in("status", ["pendiente", "procesando"]);
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  return (
    <dl className="divide-y divide-border text-sm">
      {[
        { label: "Saldo disponible", value: money(balance) },
        { label: "Saldo de bono", value: money(bonus) },
        { label: "Saldo congelado", value: isError ? "No disponible" : data ? money(frozenWithdrawalBalance(data)) : "…" },
      ].map(({ label, value }) => (
        <div key={label} className="flex items-center justify-between gap-3 py-3">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="shrink-0 font-bold tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}