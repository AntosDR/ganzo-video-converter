/** Props for {@link DualRangeSlider}. */
export interface DualRangeSliderProps {
	/** Minimum bound of the range. */
	min: number;
	/** Maximum bound of the range. */
	max: number;
	/** Step increment for both handles. */
	step?: number;
	/** Current start value. */
	startValue: number;
	/** Current end value. */
	endValue: number;
	/** Accessible label for the start handle. */
	startLabel: string;
	/** Accessible label for the end handle. */
	endLabel: string;
	/** Called when the start handle moves. */
	onChangeStart: (value: number) => void;
	/** Called when the end handle moves. */
	onChangeEnd: (value: number) => void;
}

/**
 * Accessible dual-handle range slider built from two synchronized native range
 * inputs sharing a highlighted selection track.
 */
export function DualRangeSlider({
	min,
	max,
	step = 0.1,
	startValue,
	endValue,
	startLabel,
	endLabel,
	onChangeStart,
	onChangeEnd,
}: DualRangeSliderProps) {
	const safeMax = max > min ? max : min + 1;
	const clampedStart = Math.max(min, Math.min(startValue, endValue));
	const clampedEnd = Math.min(safeMax, Math.max(endValue, clampedStart));
	const startPct = ((clampedStart - min) / (safeMax - min)) * 100;
	const endPct = ((clampedEnd - min) / (safeMax - min)) * 100;

	return (
		<div className="dual-range">
			<div className="dual-range-track" aria-hidden="true">
				<div
					className="dual-range-fill"
					style={{
						left: `${startPct}%`,
						width: `${Math.max(0, endPct - startPct)}%`,
					}}
				/>
			</div>
			<input
				type="range"
				className="dual-range-input dual-range-start"
				min={min}
				max={safeMax}
				step={step}
				value={clampedStart}
				aria-label={startLabel}
				onChange={(event) => {
					const next = Number(event.target.value);
					onChangeStart(Math.min(next, clampedEnd));
				}}
			/>
			<input
				type="range"
				className="dual-range-input dual-range-end"
				min={min}
				max={safeMax}
				step={step}
				value={clampedEnd}
				aria-label={endLabel}
				onChange={(event) => {
					const next = Number(event.target.value);
					onChangeEnd(Math.max(next, clampedStart));
				}}
			/>
		</div>
	);
}
