import { Button } from "./Primitives";

type PrimaryButtonProps = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, disabled = false }: PrimaryButtonProps) {
  return <Button label={label} onPress={onPress} disabled={disabled} />;
}
