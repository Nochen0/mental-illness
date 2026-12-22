import { requireOptionalNativeModule } from "expo";

type KeepAlive = { start(channelName: string, title: string, text: string): boolean; stop(): void };

// optional: a dev build made before this module existed must still launch
const native = requireOptionalNativeModule<KeepAlive>("KeepAlive");

// Android only lets the service start while the app is open; false means it did not.
export const startKeepAlive = (channelName: string, title: string, text: string): boolean => native?.start(channelName, title, text) ?? false;

export const stopKeepAlive = (): void => native?.stop();
