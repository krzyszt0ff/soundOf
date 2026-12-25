import { useId } from "react";
import type { ReactNode } from "react";
import styles from "./segmentedControl.module.css";
import clsx from "clsx";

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
    variant?: "default" | "icons";
    className?: string;
};

export function SegmentedControl<T extends string>({
    legend,
    options,
    value,
    onChange,
    variant = "default",
    className,
}: SegmentedControlProps<T>) {
    const name = useId();
    const iconsOnly = variant === "icons";

    return (
        <fieldset className={clsx(styles.fieldset, iconsOnly && styles.iconsOnly, className)}>
            <legend className={iconsOnly ? "sr-only" : styles.legend}>{legend}</legend>
            <div className={styles.options}>
                {options.map((option) => (
                    <label key={option.value} className={styles.option} title={iconsOnly ? option.label : undefined}>
                        <input
                            type="radio"
                            name={name}
                            value={option.value}
                            checked={option.value === value}
                            onChange={() => onChange(option.value)}
                            className={styles.radio}
                        />
                        {option.icon}
                        <span className={iconsOnly ? "sr-only" : undefined}>{option.label}</span>
                    </label>
                ))}
            </div>
        </fieldset>
    );
}