import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { CustomList } from "@veoveo/shared";
import {
  getMyLists,
  getPublicLists,
  toggleLikeList,
  generateShareLink,
} from "../../services/list";
import { ListCard } from "./ListCard";
import { CreateListModal } from "./CreateListModal";
import { Button } from "../../../../shared/components/ui/button";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../../../shared/components/ui/tabs";
import { ListPlus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../../../auth/hooks/useAuth";

export const UserLists: React.FC = () => {
  const [myLists, setMyLists] = useState<CustomList[]>([]);
  const [publicLists, setPublicLists] = useState<CustomList[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const navigate = useNavigate();
  const { user } = useAuth();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [mine, publicOnes] = await Promise.all([
        getMyLists(),
        getPublicLists(),
      ]);
      setMyLists(mine);
      setPublicLists(publicOnes);
    } catch (error) {
      console.error("Error fetching lists:", error);
      toast.error("Error al cargar las listas");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleLike = async (listId: string) => {
    try {
      await toggleLikeList(listId);
      // Refresh to get updated like count
      fetchData();
    } catch {
      toast.error("Error al dar like");
    }
  };

const handleShare = async (list: CustomList) => {
  try {
    const listId = list._id || list.id || "";
    const baseUrl = `${window.location.origin}/social/list/${listId}`;
    let shareUrl = baseUrl;

    if (!list.isPublic) {
      const { shareToken } = await generateShareLink(listId);
      shareUrl = `${baseUrl}?token=${shareToken}`;
    }

    await navigator.clipboard.writeText(shareUrl);
    toast.success("Enlace copiado al portapapeles");
  } catch {
    toast.error("Error al generar el enlace para compartir");
  }
};

  const handleListClick = (listId: string) => {
    navigate(`/social/list/${listId}`);
  };

  const createButton = (
    <Button variant="outline" onClick={() => setIsModalOpen(true)}>
      Crear una lista
    </Button>
  );

  const grid = (lists: CustomList[], empty: string, action: React.ReactNode, own: (l: CustomList) => boolean) =>
    lists.length === 0 ? (
      <div className="flex flex-col items-center gap-4 rounded-xl border border-dashed px-4 py-12 text-center">
        <p className="text-muted-foreground">{empty}</p>
        {action}
      </div>
    ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {lists.map((list) => (
          <ListCard
            key={list._id || list.id}
            list={list}
            isOwner={own(list)}
            onLike={handleLike}
            onShare={handleShare}
            onClick={handleListClick}
          />
        ))}
      </div>
    );

  return (
    <div className="space-y-4">
      <Tabs defaultValue="my-lists">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="my-lists">Mis listas</TabsTrigger>
            <TabsTrigger value="discover">Descubrir</TabsTrigger>
          </TabsList>
          <Button onClick={() => setIsModalOpen(true)}>
            <ListPlus /> Nueva lista
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-12" role="status" aria-label="Cargando listas">
            <Loader2 className="size-8 animate-spin text-primary" />
          </div>
        ) : (
          <>
            <TabsContent value="my-lists" className="pt-4">
              {grid(myLists, "Aún no tienes listas. Junta tus títulos por tema.", createButton, () => true)}
            </TabsContent>
            <TabsContent value="discover" className="pt-4">
              {grid(publicLists, "Todavía no hay listas públicas. Crea la primera.", createButton, (l) => l.userId === user?.id)}
            </TabsContent>
          </>
        )}
      </Tabs>

      <CreateListModal open={isModalOpen} onOpenChange={setIsModalOpen} onSuccess={fetchData} />
    </div>
  );
};
