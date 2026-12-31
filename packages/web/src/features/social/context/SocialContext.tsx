import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { toast } from "sonner";
import * as SocialService from "../services/social";
import { generateKeyPair, encryptMessage, decryptMessage } from "../services/crypto";
import type { FriendRequest, Recommendation } from "@veoveo/shared";
import { acquireSocket, releaseSocket } from "../../../core/api/socket";

interface SocialContextType {
  friends: any[];
  requests: FriendRequest[];
  sentRequests: any[];
  recommendations: Recommendation[];
  messages: any[];
  loading: boolean;
  refreshSocialData: () => Promise<void>;
  sendRequest: (toId: string) => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  rejectRequest: (requestId: string) => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
  updateProfile: (data: {
    bio?: string;
    socialLinks?: any;
    name?: string;
    publicKey?: string;
  }) => Promise<void>;
  /** false: the message was not sent */
  sendMessage: (toId: string, content: string) => Promise<boolean>;
  getMessages: (friendId: string) => Promise<void>;
  deleteChat: (friendId: string) => Promise<void>;
  recommend: (data: {
    toId: string;
    mediaId: string;
    mediaType: "movie" | "series";
    mediaTitle?: string;
    mediaPoster?: string;
    message?: string;
  }) => Promise<void>;
  search: (query: string) => Promise<any[]>;
  publicKey: string | null;
}

const SocialContext = createContext<SocialContextType | undefined>(undefined);

export const SocialProvider: React.FC<{ children: ReactNode }> = ({
  children,
}) => {
  const { accessToken, user } = useAuth();
  const [friends, setFriends] = useState<any[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [keys, setKeys] = useState<{
    publicKey: string;
    privateKey: string;
  } | null>(null);
  // Load or generate keys
  useEffect(() => {
    const loadKeys = async () => {
      const stored = localStorage.getItem("veoveo_chat_keys");
      if (stored) {
        const parsed = JSON.parse(stored);
        setKeys(parsed);
        // Sync public key with server once per user+key, not on every page load
        const marker = `${user?.id}:${parsed.publicKey}`;
        if (accessToken && localStorage.getItem("veoveo_chat_keys_synced") !== marker) {
          SocialService.updateProfile({ publicKey: parsed.publicKey })
            .then(() => localStorage.setItem("veoveo_chat_keys_synced", marker))
            .catch(() => {});
        }
      } else {
        const newKeys = await generateKeyPair();
        localStorage.setItem("veoveo_chat_keys", JSON.stringify(newKeys));
        setKeys(newKeys);
        if (accessToken) {
          SocialService.updateProfile({ publicKey: newKeys.publicKey });
        }
      }
    };
    if (user && accessToken) {
      loadKeys();
    }
  }, [user, accessToken]);

  const decryptMessageItem = useCallback(
    async (m: any) => {
      if (!keys?.privateKey || !m.encryptedKey || !m.iv) return m;
      const myId = String(user?.id || (user as any)?._id);
      const isMine = String(m.from) === myId;
      // Own messages carry the AES key wrapped with the sender's public key
      const wrappedKey = isMine ? m.senderEncryptedKey : m.encryptedKey;
      if (!wrappedKey) return { ...m, content: "[Mensaje enviado desde otro dispositivo]" };
      const decrypted = await decryptMessage(
        m.content,
        wrappedKey,
        m.iv,
        keys.privateKey
      );
      return { ...m, content: decrypted };
    },
    [keys, user]
  );
  // socket handlers read the latest decrypt fn without reconnecting when keys load
  const decryptRef = React.useRef(decryptMessageItem);
  decryptRef.current = decryptMessageItem;

  const refreshSocialData = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const data = await SocialService.getSocialData();
      setFriends(data.friends || []);
      setRequests(data.requests || []);
      setSentRequests(data.sentRequests || []);
      setRecommendations(data.recommendations || []);
    } catch (error) {
      console.error("Error refreshing social data:", error);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    if (user && accessToken) {
      refreshSocialData();

      const socket = acquireSocket();
      const onMessage = async (message: any) => {
        const decrypted = await decryptRef.current(message);
        setMessages((prev) => {
          if (
            prev.some((m) => (m._id || m.id) === (decrypted._id || decrypted.id))
          )
            return prev;
          return [...prev, decrypted];
        });
      };
      const onFriendChange = () => refreshSocialData();
      socket.on("new-message", onMessage);
      socket.on("friend-request-received", onFriendChange);
      socket.on("friend-request-response", onFriendChange);

      return () => {
        socket.off("new-message", onMessage);
        socket.off("friend-request-received", onFriendChange);
        socket.off("friend-request-response", onFriendChange);
        releaseSocket();
      };
    }
  }, [user?.id, accessToken, refreshSocialData]);

  const sendRequest = async (toId: string) => {
    if (!accessToken) return;
    await SocialService.sendFriendRequest(toId);
    await refreshSocialData();
  };

  const acceptRequest = async (requestId: string) => {
    if (!accessToken) return;
    await SocialService.respondToRequest(requestId, "accepted");
    await refreshSocialData();
  };

  const rejectRequest = async (requestId: string) => {
    if (!accessToken) return;
    await SocialService.respondToRequest(requestId, "rejected");
    await refreshSocialData();
  };

  const removeFriend = async (friendId: string) => {
    if (!accessToken) return;
    await SocialService.removeFriend(friendId);
    await refreshSocialData();
  };

  const updateProfile = async (data: {
    bio?: string;
    socialLinks?: any;
    name?: string;
    publicKey?: string;
  }) => {
    if (!accessToken) return;
    await SocialService.updateProfile(data);
  };

  const sendMessage = async (toId: string, content: string) => {
    if (!accessToken || !keys) return false;
    try {
      // 1. Get recipient's public key
      const { publicKey: recipientPublicKey } = await SocialService.getPublicKey(
        toId
      );

      if (!recipientPublicKey) {
        // the key is created the first time the friend signs in with chat support
        toast.error("Tu amigo aún no activó el chat. Pídele que inicie sesión.");
        return false;
      }

      // 2. Encrypt message
      const encrypted = await encryptMessage(
        content,
        recipientPublicKey,
        keys.publicKey
      );

      // 3. Send encrypted blob
      await SocialService.sendMessage(
        toId,
        encrypted.encryptedContent,
        encrypted.encryptedKey,
        encrypted.iv,
        encrypted.senderEncryptedKey
      );
      return true;
    } catch (err) {
      console.error("Error sending E2EE message:", err);
      toast.error("No pudimos enviar el mensaje");
      return false;
    }
  };

  const getMessages = async (friendId: string) => {
    if (!accessToken) return;
    const msgs = await SocialService.getMessages(friendId);
    const decryptedMsgs = await Promise.all(
      msgs.map((m: any) => decryptMessageItem(m))
    );
    setMessages(decryptedMsgs);
  };

  const deleteChat = async (friendId: string) => {
    if (!accessToken) return;
    await SocialService.deleteChat(friendId);
    setMessages([]);
  };

  const recommend = async (data: {
    toId: string;
    mediaId: string;
    mediaType: "movie" | "series";
    mediaTitle?: string;
    mediaPoster?: string;
    message?: string;
  }) => {
    if (!accessToken) return;
    await SocialService.recommendMedia(data);
  };

  const search = async (query: string) => {
    if (!accessToken) return [];
    return await SocialService.searchUsers(query);
  };

  return (
    <SocialContext.Provider
      value={{
        friends,
        requests,
        sentRequests,
        recommendations,
        messages,
        loading,
        refreshSocialData,
        sendRequest,
        acceptRequest,
        rejectRequest,
        removeFriend,
        updateProfile,
        sendMessage,
        getMessages,
        deleteChat,
        recommend,
        search,
        publicKey: keys?.publicKey || null,
      }}
    >
      {children}
    </SocialContext.Provider>
  );
};

export const useSocial = () => {
  const context = useContext(SocialContext);
  if (!context) throw new Error("useSocial must be used within SocialProvider");
  return context;
};
