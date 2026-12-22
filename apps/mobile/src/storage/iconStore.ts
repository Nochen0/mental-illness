import { Directory, File, Paths } from "expo-file-system";
import type { IconStore } from "../champions/directory";

// In documents rather than the cache folder, which Android may empty at any time.
const folder = () => new Directory(Paths.document, "game-icons");
const PARTIAL = ".part";

export const iconStore: IconStore = {
  async list() {
    const dir = folder();
    if (!dir.exists) return [];
    return dir.list().flatMap((f) => (f instanceof File && !f.name.endsWith(PARTIAL) ? [{ name: f.name, uri: f.uri }] : []));
  },
  async save(url, name) {
    const dir = folder();
    dir.create({ intermediates: true, idempotent: true });
    // Android writes straight into the target, so a download cut short must not land under the real name.
    const file = await File.downloadFileAsync(url, new File(dir, name + PARTIAL), { idempotent: true });
    file.rename(name);
    return file.uri;
  },
  async remove(name) {
    const file = new File(folder(), name);
    if (file.exists) file.delete();
  },
};
