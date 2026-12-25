import type { Pairing } from "../agentApi";

type Props = { addresses: Pairing["addresses"]; value: string; onChange: (url: string) => void };

const label = ({ url, name }: Props["addresses"][number]) => {
  const host = url.replace(/^wss?:\/\//, "").replace(/:\d+$/, "");
  return name ? `${host} (${name})` : host;
};

export function AddressSelect({ addresses, value, onChange }: Props) {
  return (
    <label className="field">
      <span className="dim">Phone can't connect? Try another address</span>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {addresses.map((a) => (
          <option key={a.url} value={a.url}>
            {label(a)}
          </option>
        ))}
      </select>
    </label>
  );
}
