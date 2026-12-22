import type { ReactNode } from "react";
import { Switch } from "react-native";
import { colors } from "../../theme/tokens";
import { SettingRow } from "./SettingRow";

type Props = { label: string; description?: ReactNode; value: boolean; onChange: (value: boolean) => void; disabled?: boolean; children?: ReactNode };

export function ToggleRow({ label, description, value, onChange, disabled, children }: Props) {
  return (
    <SettingRow
      label={label}
      description={description}
      control={
        <Switch
          accessibilityLabel={label}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ false: colors.line, true: colors.accent }}
          thumbColor={colors.text}
        />
      }
    >
      {children}
    </SettingRow>
  );
}
