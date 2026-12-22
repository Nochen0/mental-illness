import { File, Paths } from "expo-file-system";
import type { CacheStorage } from "../champions/directory";

const fileCache = (name: string): CacheStorage => ({
  async read() {
    const f = new File(Paths.document, name);
    return f.exists ? f.text() : null;
  },
  async write(text) {
    const f = new File(Paths.document, name);
    f.create({ overwrite: true });
    f.write(text);
  },
});

export const championFileCache = fileCache("champions.json");
export const rolesFileCache = fileCache("champion-roles.json");
export const runesFileCache = fileCache("runes.json");
