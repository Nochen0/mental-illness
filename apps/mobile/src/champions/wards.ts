const BASE = "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default";

// CommunityDragon mirrors the client's asset paths in lowercase
export const wardImageUrl = (imagePath: string): string => `${BASE}${imagePath.replace("/lol-game-data/assets", "").toLowerCase()}`;
