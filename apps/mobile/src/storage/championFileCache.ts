import { File, Paths } from "expo-file-system";
import type { CacheStorage } from "../champions/directory";

const file = () => new File(Paths.document, "champions.json");

export const championFileCache: CacheStorage = {
  async read() {
    const f = file();
    return f.exists ? f.text() : null;
  },
  async write(text) {
    const f = file();
    f.create({ overwrite: true });
    f.write(text);
  },
};
