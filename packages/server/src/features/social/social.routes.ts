import { Router } from "express";
import { authMiddleware, optionalAuthMiddleware } from "../../core/middleware/authMiddleware.js";
import {
  sendFriendRequest,
  respondToFriendRequest,
  getSocialData,
  recommendMedia,
  searchUsers,
  removeFriend,
  updateProfile,
  sendMessage,
  getMessages,
  markNotificationsAsRead,
  getPublicKey,
  deleteChat,
} from "./social.controller.js";
import { getUserProfile, saveFavorites, getActivity } from "./profile.controller.js";
import {
  createList,
  getMyLists,
  getPublicLists,
  getListById,
  updateList,
  deleteList,
  toggleLikeList,
  generateShareLink,
} from "./list.controller.js";

const router = Router();

// Rutas de social que requieren sesión
router.get("/", authMiddleware, getSocialData);
router.get("/search", authMiddleware, searchUsers);
router.post("/request", authMiddleware, sendFriendRequest);
router.post("/respond", authMiddleware, respondToFriendRequest);
router.delete("/friends/:friendId", authMiddleware, removeFriend);
router.put("/profile", authMiddleware, updateProfile);
router.get("/profile/:userId", authMiddleware, getUserProfile);
router.put("/favorites", authMiddleware, saveFavorites);
router.get("/activity", authMiddleware, getActivity);
router.post("/chat", authMiddleware, sendMessage);
router.get("/chat/:friendId", authMiddleware, getMessages);
router.delete("/chat/:friendId", authMiddleware, deleteChat);
router.get("/keys/:friendId", authMiddleware, getPublicKey);
router.post("/recommend", authMiddleware, recommendMedia);
router.post("/mark-read", authMiddleware, markNotificationsAsRead);

// Custom Lists Routes
router.get("/lists/public", getPublicLists);
router.get("/lists/me", authMiddleware, getMyLists);
router.get("/lists/:listId", optionalAuthMiddleware, getListById);
router.post("/lists/:listId/share", authMiddleware, generateShareLink);
router.post("/lists", authMiddleware, createList);
router.put("/lists/:listId", authMiddleware, updateList);
router.delete("/lists/:listId", authMiddleware, deleteList);
router.post("/lists/:listId/like", authMiddleware, toggleLikeList);

export default router;