import { useState, useEffect } from "react";
import { Button } from "../../../../shared/components/ui/button";
import { Textarea } from "../../../../shared/components/ui/textarea";
import { Loader2, Edit2 } from "lucide-react";
import { RatingStars } from "./RatingStars";
import { upsertReview, getReviewByMediaId } from "../../services/review";
import { useAuth } from "../../../auth/hooks/useAuth";
import { toast } from "sonner";
import type { Review } from "@veoveo/shared";

interface ReviewSectionProps {
  mediaId: string;
  mediaType: "movie" | "series";
  onLogin: () => void;
}

export function ReviewSection({ mediaId, mediaType, onLogin }: ReviewSectionProps) {
  const { user } = useAuth();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [existingReview, setExistingReview] = useState<Review | null>(null);

  useEffect(() => {
    async function fetchReview() {
      // A new title must not keep the review of the previous one
      setExistingReview(null);
      setRating(0);
      setComment("");
      setLoading(true);
      if (!user) {
        setLoading(false);
        return;
      }
      try {
        const review = await getReviewByMediaId(mediaId, mediaType);
        if (review) {
          setExistingReview(review);
          setRating(review.rating);
          setComment(review.comment || "");
          setIsEditing(false);
        } else {
          setIsEditing(true);
        }
      } catch (error) {
        console.error("Error fetching review:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchReview();
  }, [mediaId, user]);

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error("Elige una calificación");
      return;
    }

    setSubmitting(true);
    try {
      await upsertReview({
        mediaId,
        mediaType,
        rating,
        comment,
      });
      const updatedReview: Review = {
        mediaId,
        mediaType,
        rating,
        comment,
        createdAt: existingReview?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setExistingReview(updatedReview);
      setIsEditing(false);
      toast.success("Guardamos tu reseña");
    } catch (error) {
      console.error("Error saving review:", error);
      toast.error("No pudimos guardar tu reseña");
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) {
    return (
      <section className="flex flex-wrap items-center gap-3">
        <p className="font-semibold">Inicia sesión para reseñar</p>
        <Button variant="outline" onClick={onLogin}>
          Iniciar sesión
        </Button>
      </section>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center p-8" role="status" aria-label="Cargando tu reseña">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <section className="max-w-2xl space-y-4">
      <h2 className="text-xl font-bold">Tu reseña</h2>
      {isEditing ? (
        <>
          <div className="space-y-2">
            <p className="text-sm font-semibold">¿Qué te pareció?</p>
            <RatingStars rating={rating} onRatingChange={setRating} interactive size={32} />
          </div>
          <div className="space-y-2">
            <label htmlFor="review-comment" className="text-sm font-semibold">
              Tu opinión (opcional)
            </label>
            <Textarea
              id="review-comment"
              placeholder="Cuenta qué te gustó y qué no."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="min-h-[120px] resize-y bg-card"
            />
          </div>
          <div className="flex justify-end gap-2">
            {existingReview && (
              <Button variant="ghost" onClick={() => setIsEditing(false)} disabled={submitting}>
                Cancelar
              </Button>
            )}
            <Button onClick={handleSubmit} disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
              {existingReview ? "Actualizar reseña" : "Guardar reseña"}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <RatingStars rating={rating} size={24} />
              <p className="text-xs text-muted-foreground">
                Última actualización:{" "}
                {existingReview?.updatedAt && new Date(existingReview.updatedAt).toLocaleDateString("es-ES")}
              </p>
            </div>
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              <Edit2 aria-hidden="true" />
              Editar
            </Button>
          </div>
          {comment ? (
            <p className="rounded-xl border bg-card p-4 [overflow-wrap:anywhere]">{comment}</p>
          ) : (
            <p className="text-muted-foreground">Sin comentario. Pulsa Editar para añadir uno.</p>
          )}
        </>
      )}
    </section>
  );
}
