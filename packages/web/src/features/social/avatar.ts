import { predefinedAvatars } from "../../shared/components/common/PredefinedAvatars";

/** The API stores avatar ids; a value that is not an id is already a URL. */
export const avatarUrl = (value?: string) =>
  predefinedAvatars.find((a) => a.id === value)?.url ?? value;
