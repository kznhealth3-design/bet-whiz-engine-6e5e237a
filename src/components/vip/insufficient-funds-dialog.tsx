import { Link } from "@tanstack/react-router";
import { Headphones, Wallet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { money } from "@/lib/sports";
import { openSmartsuppChat, SUPPORT_MESSAGES } from "@/lib/support";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Nombre del producto: "membresía Premium", "seguro de apuestas"… */
  concept: string;
  price: number;
  balance: number;
};

export function InsufficientFundsDialog({ open, onOpenChange, concept, price, balance }: Props) {
  const missing = Math.max(0, price - balance);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[340px] rounded-2xl border-gold/50">
        <DialogHeader>
          <DialogTitle className="font-display text-base font-bold">
            Saldo insuficiente
          </DialogTitle>
          <DialogDescription className="text-xs">
            Para activar {concept} necesitas {money(price)} y tu saldo disponible es{" "}
            {money(balance)}. Deposita {money(missing)} o contacta con soporte para pagar la cuota y
            activar tu cuenta.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1 space-y-2">
          <Button
            asChild
            className="gold-gradient h-11 w-full font-display text-sm font-bold text-primary-foreground"
          >
            <Link to="/wallet" onClick={() => onOpenChange(false)}>
              <Wallet className="mr-2 size-4" /> DEPOSITAR FONDOS
            </Link>
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full font-display text-sm font-bold"
            onClick={() => {
              onOpenChange(false);
              const msg = concept.toLowerCase().includes("seguro")
                ? SUPPORT_MESSAGES.insurance(money(price))
                : SUPPORT_MESSAGES.membership(money(price));
              void openSmartsuppChat(msg);
            }}
          >
            <Headphones className="mr-2 size-4" /> PEDIR DATOS DE PAGO
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
