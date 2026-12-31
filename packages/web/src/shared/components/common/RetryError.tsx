import { Button } from "../ui/button";

export function RetryError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="text-center py-8 px-4">
      <p className="text-muted-foreground mb-4">{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Reintentar
      </Button>
    </div>
  );
}
