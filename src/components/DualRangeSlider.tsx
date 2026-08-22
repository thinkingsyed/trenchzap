import React, { useState } from 'react';

interface DualRangeSliderProps {
  min: number;
  max: number;
  minVal: number;
  maxVal: number;
  step?: number;
  maxLimitForMin?: number;
  minLimitForMax?: number;
  onChange: (minVal: number, maxVal: number) => void;
  accentHex?: string;
  ariaLabelPrefix?: string;
}

export const DualRangeSlider: React.FC<DualRangeSliderProps> = ({
  min,
  max,
  minVal,
  maxVal,
  step = 1,
  maxLimitForMin,
  minLimitForMax,
  onChange,
  accentHex = '#00C2FF',
  ariaLabelPrefix = 'Parameter',
}) => {
  const [activeThumb, setActiveThumb] = useState<'min' | 'max' | null>(null);

  const effectiveCeilForMin = maxLimitForMin !== undefined ? Math.min(maxVal, maxLimitForMin) : maxVal;
  const effectiveFloorForMax = minLimitForMax !== undefined ? Math.max(minVal, minLimitForMax) : minVal;

  const clampedMin = Math.max(min, Math.min(effectiveCeilForMin, minVal));
  const clampedMax = Math.min(max, Math.max(effectiveFloorForMax, maxVal));

  const minPercent = Math.min(100, Math.max(0, ((clampedMin - min) / (max - min)) * 100));
  const maxPercent = Math.min(100, Math.max(0, ((clampedMax - min) / (max - min)) * 100));
  
  const minLimitPercent = maxLimitForMin !== undefined
    ? Math.min(100, Math.max(0, ((maxLimitForMin - min) / (max - min)) * 100))
    : null;
  const limitPercent = minLimitForMax !== undefined
    ? Math.min(100, Math.max(0, ((minLimitForMax - min) / (max - min)) * 100))
    : null;

  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const ceil = maxLimitForMin !== undefined ? Math.min(clampedMax, maxLimitForMin) : clampedMax;
    const value = Math.max(min, Math.min(Number(e.target.value), ceil));
    onChange(value, clampedMax);
  };

  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const floor = minLimitForMax !== undefined ? Math.max(clampedMin, minLimitForMax) : clampedMin;
    const value = Math.min(max, Math.max(Number(e.target.value), floor));
    onChange(clampedMin, value);
  };

  // Determine z-index dynamically so handles can always be grabbed smoothly
  const minZIndex = activeThumb === 'min' || clampedMin > max - (max - min) * 0.1 ? 30 : 20;
  const maxZIndex = activeThumb === 'max' ? 30 : 20;

  return (
    <div className="relative flex items-center w-full h-5 py-2 select-none touch-none">
      {/* Background Full Track */}
      <div className="absolute w-full h-1.5 bg-neutral-800 rounded-full border border-neutral-700/50" />

      {/* Highlighted Active Range Bar between min and max */}
      <div
        className="absolute h-1.5 rounded-full transition-[left,width] duration-75"
        style={{
          left: `${minPercent}%`,
          width: `${Math.max(0, maxPercent - minPercent)}%`,
          backgroundColor: accentHex,
          boxShadow: `0 0 8px ${accentHex}40`,
        }}
      />

      {/* Min Ceiling Limit Marker */}
      {minLimitPercent !== null && minLimitPercent >= 0 && minLimitPercent <= 100 && (
        <div
          className="absolute h-3 w-0.5 bg-pump-green z-10 pointer-events-none rounded-full shadow-[0_0_6px_#00FFA3]"
          style={{ left: `${minLimitPercent}%` }}
          title={`Threshold ceiling for min: ${maxLimitForMin}`}
        />
      )}

      {/* Floor Limit Marker for Max Handle */}
      {limitPercent !== null && limitPercent >= 0 && limitPercent <= 100 && (
        <div
          className="absolute h-3 w-0.5 bg-pump-green z-10 pointer-events-none rounded-full shadow-[0_0_6px_#00FFA3]"
          style={{ left: `${limitPercent}%` }}
          title={`Threshold floor limit: ${minLimitForMax}`}
        />
      )}

      {/* Min Handle Input */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedMin}
        aria-label={`${ariaLabelPrefix} minimum slider`}
        onMouseDown={() => setActiveThumb('min')}
        onTouchStart={() => setActiveThumb('min')}
        onChange={handleMinChange}
        className="dual-range-input pointer-events-none absolute w-full h-1.5 appearance-none bg-transparent"
        style={{
          '--thumb-color': accentHex,
          zIndex: minZIndex,
        } as React.CSSProperties}
      />

      {/* Max Handle Input */}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={clampedMax}
        aria-label={`${ariaLabelPrefix} maximum slider`}
        onMouseDown={() => setActiveThumb('max')}
        onTouchStart={() => setActiveThumb('max')}
        onChange={handleMaxChange}
        className="dual-range-input pointer-events-none absolute w-full h-1.5 appearance-none bg-transparent"
        style={{
          '--thumb-color': accentHex,
          zIndex: maxZIndex,
        } as React.CSSProperties}
      />
    </div>
  );
};
