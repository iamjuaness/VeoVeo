import { useState } from "react";
import { Button } from "../../shared/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../shared/components/ui/dialog";
import { LetterboxdImport } from "./LetterboxdImport";

/** First steps for an account with no watched films. */
export function ImportPrompt({ empty }: { empty: boolean }) {
  const [open, setOpen] = useState(false);
  // Stay mounted while the dialog is open: the list fills up during the import.
  if (!empty && !open) return null;
  return (
    <div className="mb-6 flex flex-col items-start gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-bold">Empieza tu historial</h2>
        <p className="text-sm text-muted-foreground">
          Marca una película como vista, o trae tus películas y reseñas de Letterboxd.
        </p>
      </div>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Importar de Letterboxd
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[80dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Importar</DialogTitle>
          </DialogHeader>
          <LetterboxdImport />
        </DialogContent>
      </Dialog>
    </div>
  );
}
