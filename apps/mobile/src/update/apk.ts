import { Directory, File, Paths } from "expo-file-system";
import { startActivityAsync } from "expo-intent-launcher";
import type { Release } from "./release";

const APK_TYPE = "application/vnd.android.package-archive";
const GRANT_READ = 1;

const folder = () => new Directory(Paths.cache, "update");

export function removeDownloads(): void {
  const dir = folder();
  if (dir.exists) dir.delete();
}

export async function downloadApk({ version, size, url }: Release, onProgress: (fraction: number) => void): Promise<File> {
  const name = `mental-illness-${version}.apk`;
  const done = new File(folder(), name);
  if (done.exists && done.size === size) return done;
  removeDownloads();
  folder().create({ intermediates: true, idempotent: true });
  const file = await File.downloadFileAsync(url, new File(folder(), `${name}.part`), {
    idempotent: true,
    onProgress: ({ bytesWritten }) => onProgress(Math.min(1, bytesWritten / size)),
  });
  if (file.size !== size) throw new Error("incomplete download");
  file.rename(name);
  return file;
}

// Android's installer takes over; it refuses an APK signed with a different key
export async function installApk(file: File): Promise<void> {
  await startActivityAsync("android.intent.action.VIEW", { data: file.contentUri, type: APK_TYPE, flags: GRANT_READ });
}
