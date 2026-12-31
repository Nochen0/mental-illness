import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { AutoAccepter } from "./autoAccept";
import type { SocketHooks } from "./lcu/socket";
import { CommandHandler } from "./commands";
import { loadOrCreateControlToken } from "./config/controlToken";
import { DeviceStore } from "./config/devices";
import { PrefsStore } from "./config/prefs";
import type { Settings } from "./config/settings";
import { startControlApi } from "./controlApi";
import { GameWatcher } from "./game/watcher";
import { LcuConnection } from "./lcu/connection";
import { FailureLimiter } from "./limiter";
import type { Logger } from "./log";
import { buildPairingInfo, type PairingInfo } from "./network";
import { PairingManager } from "./pairing";
import { PushNotifier } from "./push/notifier";
import type { Platform } from "./platform/types";
import { startPhoneServer } from "./phoneServer";
import { RingLogger } from "./ringLogger";
import { AgentStore } from "./state/store";

export type AgentOptions = {
  platform: Platform;
  configDir: string;
  settings: Settings;
  logger: Logger;
  retryMs?: number;
  authTimeoutMs?: number;
  pairing?: PairingManager;
  // open a pairing window at start when no device is paired yet
  autoPairing?: boolean;
  // raw LCU frame hooks, used by --debug
  hooks?: SocketHooks;
  // tests point this away from Expo
  pushUrl?: string;
};

// the control port doubles as the single-instance lock: whoever binds it is the agent
export class PortInUseError extends Error {
  constructor(readonly port: number) {
    super(`port ${port} is already in use`);
  }
}

const isAddrInUse = (err: unknown) => (err as { code?: string })?.code === "EADDRINUSE";

export async function createAgent(opts: AgentOptions) {
  const logs = new RingLogger(opts.logger);
  const store = new AgentStore();
  const devices = await DeviceStore.open(join(opts.configDir, "devices.json"), logs);
  const pairing = opts.pairing ?? new PairingManager();
  const limiter = new FailureLimiter();
  const conn = new LcuConnection({
    platform: opts.platform,
    lockfilePath: opts.settings.lockfilePath,
    store,
    logger: logs,
    retryMs: opts.retryMs,
    hooks: opts.hooks,
  });
  const prefs = await PrefsStore.open(join(opts.configDir, "prefs.json"), logs);
  store.update({ prefs: prefs.current });
  prefs.onChange((next) => store.update({ prefs: next }));
  devices.onRevoked(() => {
    if (devices.count === 0) void prefs.reset();
  });
  const commands = new CommandHandler(conn, store, logs, prefs);
  const autoAccept = new AutoAccepter({
    store,
    prefs: () => prefs.current,
    onPrefsChange: (listener) => prefs.onChange(listener),
    accept: () => commands.run({ name: "accept" }),
    logger: logs,
  });
  const gameWatcher = new GameWatcher({ store, port: opts.settings.gamePort, logger: logs });
  const push = new PushNotifier({ store, devices, logger: logs, url: opts.pushUrl });
  const token = await loadOrCreateControlToken(opts.configDir);
  let phonePort = 0;
  let control: ReturnType<typeof startControlApi>;
  try {
    control = startControlApi({
      port: opts.settings.controlPort,
      token,
      settings: opts.settings,
      configDir: opts.configDir,
      prefs,
      phonePort: () => phonePort,
      store,
      devices,
      pairing,
      logs,
      logger: logs,
    });
  } catch (err) {
    if (isAddrInUse(err)) throw new PortInUseError(opts.settings.controlPort);
    throw err;
  }
  let phone: ReturnType<typeof startPhoneServer>;
  try {
    phone = startPhoneServer({
      port: opts.settings.phonePort,
      store,
      devices,
      pairing,
      commands,
      limiter,
      logger: logs,
      resyncLcu: () => conn.resync(),
      authTimeoutMs: opts.authTimeoutMs,
    });
  } catch (err) {
    control.stop();
    if (isAddrInUse(err)) throw new PortInUseError(opts.settings.phonePort);
    throw err;
  }
  phonePort = phone.port;

  const pairingInfo = (secret: string): PairingInfo =>
    buildPairingInfo({ secret, port: phone.port, publicUrl: opts.settings.publicUrl, pairingUrl: opts.settings.pairingUrl, interfaces: networkInterfaces() });

  let firstRunPairing: (PairingInfo & { expiresAt: number }) | null = null;
  if ((opts.autoPairing ?? true) && devices.count === 0) {
    const { secret, expiresAt } = pairing.open();
    firstRunPairing = { ...pairingInfo(secret), expiresAt };
    logs.info("no paired devices: pairing window opened", { expiresAt });
  }

  conn.start();
  autoAccept.start();
  gameWatcher.start();
  push.start();
  return {
    store,
    conn,
    devices,
    prefs,
    pairing,
    logs,
    controlToken: token,
    phonePort: phone.port,
    controlPort: control.port,
    firstRunPairing,
    openPairing: () => {
      const { secret, expiresAt } = pairing.open();
      return { ...pairingInfo(secret), expiresAt };
    },
    async stop() {
      autoAccept.stop();
      gameWatcher.stop();
      push.stop();
      phone.stop();
      control.stop();
      await conn.stop();
    },
  };
}
export type Agent = Awaited<ReturnType<typeof createAgent>>;
