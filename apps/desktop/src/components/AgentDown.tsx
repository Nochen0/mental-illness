import { invoke } from "@tauri-apps/api/core";

export function AgentDown({ error }: { error: string }) {
  return (
    <div className="card">
      <div className="row">
        <i className="dot bad" />
        <div className="grow">
          <b>The agent isn't running</b>
          <div className="dim">{error}</div>
        </div>
      </div>
      <button className="primary wide" onClick={() => invoke("restart_agent")}>
        Restart
      </button>
      <div className="actions">
        <button className="link" onClick={() => invoke("open_log_folder")}>
          Open log folder
        </button>
      </div>
    </div>
  );
}
