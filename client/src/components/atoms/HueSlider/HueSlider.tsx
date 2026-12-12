import type { ComponentProps } from "react";
import clsx from "clsx";
import styles from "./hueSlider.module.css";

type HueSliderProps = Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "min" | "max"> & {
    value: number;
    onChange: (hue: number) => void;
};

export function HueSlider({ value, onChange, className, style, ...props }: HueSliderProps) {
    return (
        <input
            {...props}
            type="range"
            min={0}
            max={359}
            step={1}
            value={value}
            onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
            className={clsx(styles.slider, "pin-tint", className)}
            style={{ ...style, "--pin-hue": value }}
        />
    );
}