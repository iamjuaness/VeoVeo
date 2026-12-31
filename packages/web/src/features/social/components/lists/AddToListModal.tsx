import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../../shared/components/ui/dialog";
import { Button } from "../../../../shared/components/ui/button";
import { getMyLists, updateList, createList } from "../../services/list";
import type { CustomList, CustomListItem } from "@veoveo/shared";
import {
  Loader2,
  Plus,
  List as ListIcon,
  Check,
  PlusCircle,
} from "lucide-react";
import { toast } from "sonner";
import { CreateListModal } from "./CreateListModal";

interface AddToListModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mediaId: string;
  mediaType: "movie" | "series";
  mediaTitle: string;
  mediaPoster: string;
}

export const AddToListModal: React.FC<AddToListModalProps> = ({
  open,
  onOpenChange,
  mediaId,
  mediaType,
  mediaTitle,
  mediaPoster,
}) => {
  const [lists, setLists] = useState<CustomList[]>([]);
  const [loading, setLoading] = useState(false);
  const [addingToListId, setAddingToListId] = useState<string | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    if (open) {
      fetchLists();
    }
  }, [open]);

  const fetchLists = async () => {
    setLoading(true);
    try {
      const data = await getMyLists();
      setLists(data);
    } catch (error) {
      console.error("Error fetching lists:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddToList = async (list: CustomList) => {
    if (list.items.some((item) => item.mediaId === mediaId)) {
      toast.info("Ya está en esta lista");
      return;
    }

    setAddingToListId(list._id || list.id || null);
    try {
      const newItem: CustomListItem = {
        mediaId,
        mediaType,
        mediaTitle,
        mediaPoster,
        addedAt: new Date(),
      };

      const updatedItems = [...list.items, newItem];
      await updateList(list._id || list.id || "", { items: updatedItems });

      toast.success(`Añadido a "${list.title}"`);
      // Update local state
      // compare one resolved key: lists carry _id or id, and undefined === undefined matched every list
      const listKey = list._id || list.id;
      setLists((prev) =>
        prev.map((l) =>
          (l._id || l.id) === listKey ? { ...l, items: updatedItems } : l,
        ),
      );
    } catch {
      toast.error("Error al añadir a la lista");
    } finally {
      setAddingToListId(null);
    }
  };

  const handleCreateAndAdd = async (data: Partial<CustomList>) => {
    try {
      const newList = await createList(data);
      const newItem: CustomListItem = {
        mediaId,
        mediaType,
        mediaTitle,
        mediaPoster,
        addedAt: new Date(),
      };

      const updatedItems = [...(newList.items || []), newItem];
      await updateList(newList._id || newList.id || "", {
        items: updatedItems,
      });

      toast.success(`Lista "${data.title}" creada y "${mediaTitle}" añadida`);
      fetchLists();
      setIsCreateModalOpen(false);
    } catch (error) {
      console.error("Error creating and adding to list:", error);
      toast.error("Error al crear la lista y añadir el elemento");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-sm gap-0 p-0 text-left">
          <div className="p-6 pb-2">
            <DialogHeader>
              <DialogTitle className="">
                Añadir a lista
              </DialogTitle>
              <DialogDescription className="text-sm">
                Organiza "{mediaTitle}" en tus colecciones personales.
              </DialogDescription>
            </DialogHeader>
          </div>

          <div className="px-6 py-4 space-y-3 max-h-[350px] overflow-y-auto scrollbar-hide ">
            {loading ? (
              <div 
                className="py-12 flex flex-col items-center justify-center space-y-4"
                aria-live="polite"
              >
                <Loader2 className="w-10 h-10 text-primary animate-spin" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">
                  Cargando tus listas...
                </p>
              </div>
            ) : lists.length === 0 ? (
              <div className="text-center py-12 px-4 border border-dashed rounded-xl">
                <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4" aria-hidden="true">
                  <ListIcon className="w-8 h-8 text-muted-foreground" />
                </div>
                <h4 className="font-bold mb-1">Aún no tienes listas</h4>
                <p className="text-xs text-muted-foreground mb-6">
                  Crea una para guardar este título.
                </p>
                <Button
                  onClick={() => setIsCreateModalOpen(true)}
                  className="w-full"
                >
                  <PlusCircle className="w-5 h-5 mr-2" aria-hidden="true" />
                  Crear lista
                </Button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(true)}
                  className="w-full flex items-center gap-3 p-3 rounded-lg border border-dashed hover:bg-accent group mb-2 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/50"
                  aria-label="Crear nueva lista"
                >
                  <div className="p-2" aria-hidden="true">
                    <Plus className="w-5 h-5 text-primary" />
                  </div>
                  <span className="font-semibold text-sm">
                    Crear nueva lista
                  </span>
                </button>

                <div className="space-y-2" role="list">
                  {lists.map((list) => {
                    const alreadyInList = list.items.some(
                      (item) => item.mediaId === mediaId,
                    );
                    const isAdding = addingToListId === (list._id || list.id);

                    return (
                      <button
                        key={list._id || list.id}
                        type="button"
                        onClick={() => handleAddToList(list)}
                        disabled={alreadyInList || isAdding}
                        aria-label={alreadyInList ? `Ya está en la lista ${list.title}` : `Añadir a la lista ${list.title}`}
                        className={`w-full flex items-center justify-between p-3 rounded-lg border focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/50 ${
                          alreadyInList
                            ? "bg-accent cursor-default"
                            : "hover:border-primary"
                        }`}
                        role="listitem"
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-lg ${alreadyInList ? "bg-primary text-primary-foreground" : "bg-muted text-primary"}`}
                            aria-hidden="true"
                          >
                            <ListIcon className="w-4 h-4" />
                          </div>
                          <div className="text-left">
                            <p className="font-semibold text-sm line-clamp-1">
                              {list.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {list.items.length} elementos
                            </p>
                          </div>
                        </div>
                        {isAdding ? (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" aria-hidden="true" />
                        ) : alreadyInList ? (
                          <Check className="w-5 h-5 text-primary" aria-hidden="true" />
                        ) : (
                          <Plus className="w-4 h-4 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="p-4 bg-background">
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => onOpenChange(false)}
            >
              Cerrar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <CreateListModal
        open={isCreateModalOpen}
        onOpenChange={setIsCreateModalOpen}
        onSubmit={handleCreateAndAdd}
      />
    </>
  );
};
