// The client's own icons, fetched at runtime (we don't ship Riot assets), saved on the phone; all but the crown are tinted by whoever draws them.
const BASE = "https://raw.communitydragon.org/latest/plugins";

export const SWAP_ICON = `${BASE}/rcp-fe-lol-champ-select/global/default/images/summoner/up-down.svg`;
export const CHECK_ICON = `${BASE}/rcp-fe-lol-static-assets/global/default/images/check_mask.png`;
export const CLOSE_ICON = `${BASE}/rcp-fe-lol-uikit/global/default/images/x-icon.png`;
export const CROWN_ICON = `${BASE}/rcp-fe-lol-parties/global/default/icon-crown.png`;

const POSITIONS = ["top", "jungle", "middle", "bottom", "utility"];
// the client ships fill only as a PNG, in the lobby plugin rather than champ select's
const FILL_ICON = `${BASE}/rcp-fe-lol-parties/global/default/icon-position-fill.png`;

export const roleIconUrl = (position: string): string | null => {
  if (position === "fill") return FILL_ICON;
  return POSITIONS.includes(position) ? `${BASE}/rcp-fe-lol-champ-select/global/default/svg/position-${position}.svg` : null;
};

export const profileIconUrl = (iconId: number): string => `${BASE}/rcp-be-lol-game-data/global/default/v1/profile-icons/${iconId}.jpg`;

export const clientIconKey = (url: string): string => url.slice(url.lastIndexOf("/") + 1);

export const CLIENT_ICONS: readonly string[] = [SWAP_ICON, CHECK_ICON, CLOSE_ICON, CROWN_ICON, FILL_ICON, ...POSITIONS.map((p) => roleIconUrl(p)!)];
