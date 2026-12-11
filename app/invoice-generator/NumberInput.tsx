"use client";

import { useState } from "react";
import type { InputHTMLAttributes } from "react";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> & {
  value: number;
  onValue: (n: number) => void;
};

/**
 * A number box you can clear. A plain controlled <input type="number"> fed
 * Number(e.target.value) turns an empty box straight back into 0, so the
 * zero can never be deleted. This keeps what you type as text and only
 * hands numbers upward; an empty box counts as 0 and shows 0 again on blur.
 */
export default function NumberInput({ value, onValue, onBlur, ...rest }: Props) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);

  // Follow changes made elsewhere (a service preset, reset, sample data),
  // adjusting during render rather than in an effect.
  if (value !== seen) {
    setSeen(value);
    if (Number(text || 0) !== value) setText(String(value));
  }

  return (
    <input
      {...rest}
      type="number"
      inputMode="decimal"
      value={text}
      onFocus={(e) => {
        // Select the whole value so typing replaces the 0.
        e.target.select();
        rest.onFocus?.(e);
      }}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        const n = Number(t);
        onValue(t === "" || !Number.isFinite(n) ? 0 : n);
      }}
      onBlur={(e) => {
        if (text === "") setText(String(value));
        onBlur?.(e);
      }}
    />
  );
}
