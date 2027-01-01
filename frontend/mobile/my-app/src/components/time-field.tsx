import { TextInput } from './responsive-text';
import { ui } from './workspace-ui';

export const validTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** 24-hour time. The colon is added while typing, so the number pad is enough. */
export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextInput
      style={ui.input}
      accessibilityLabel={label}
      placeholder={label}
      value={value}
      keyboardType="number-pad"
      maxLength={5}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, '').slice(0, 4);
        onChange(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits);
      }}
    />
  );
}
