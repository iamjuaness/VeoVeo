import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "../ui/button";

interface ShareButtonProps {
  title: string;
  text?: string;
  className?: string;
}

/** Native share sheet on mobile, clipboard copy elsewhere. */
export function ShareButton({ title, text, className }: ShareButtonProps) {
  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, text: text ?? title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Enlace copiado");
    } catch (error) {
      // User dismissed the native sheet: nothing to report
      if ((error as DOMException)?.name !== "AbortError") {
        toast.error("No se pudo compartir");
      }
    }
  };

  return (
    <Button
      variant="outline"
      size="lg"
      onClick={handleShare}
      aria-label={`Compartir ${title}`}
      className={
        className ??
        "gap-2 bg-black/40 backdrop-blur-md border-white/30 text-white hover:bg-white hover:text-black transition-all shadow-xl"
      }
    >
      <Share2 className="w-5 h-5" />
      Compartir
    </Button>
  );
}
