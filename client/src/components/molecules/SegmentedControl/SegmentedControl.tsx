import { useId } from "react";
import type { ReactNode } from "react";
import styles from "./segmentedControl.module.css";

export type SegmentOption<T extends string> = {
    value: T;
    label: string;
    icon?: ReactNode;
};

type SegmentedControlProps<T extends string> = {
    legend: string;
    options: readonly SegmentOption<T>[];
    value: T;
    onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({ legend, options, value, onChange }: SegmentedControlProps<T>) {
    const name = useId();

    return (
        <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>{legend}</legend>
            <div className={styles.options}>
                {options.map((option) => (
                    <label key={option.value} className={styles.option}>
                        <input
                            type="radio"
                            name={name}
                            value={option.value}
                            checked={option.value === value}
                            onChange={() => onChange(option.value)}
                            className={styles.radio}
                        />
                        {option.icon}
                        <span>{option.label}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}