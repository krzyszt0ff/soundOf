import { useId } from "react";
import type { ComponentProps } from "react";
import { Input } from "@/src/components/atoms/Input/Input";
import styles from "./field.module.css";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  error?: string;
};

export function Field({ label, error, id, ...inputProps }: FieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className={styles.field}>
      <label htmlFor={inputId} className={styles.label}>{label}</label>
      <Input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && <p id={errorId} className={styles.error}>{error}</p>}
    </div>
  );
}