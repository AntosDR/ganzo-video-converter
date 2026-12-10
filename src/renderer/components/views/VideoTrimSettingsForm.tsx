import type { VideoTrimSettings } from '../../../shared/media-contract';
import type { VideoTrimSettingsErrors } from '../../types/workflow';
import { DualRangeSlider } from '../common/DualRangeSlider';

/** Props for {@link VideoTrimSettingsForm}. */
export interface VideoTrimSettingsFormProps {
	/** Current video trim parameters. */
	settings: VideoTrimSettings;
	/** Known duration of the source video in seconds, or `null` if unavailable. */
	maxDuration: number | null;
	/** Per-field validation messages. */
	errors: VideoTrimSettingsErrors;
	/** Updates the video trim settings object. */
	onChange: (next: VideoTrimSettings) => void;
}

/**
 * Form fieldset for configuring video trim start time, end time, and stream copy mode,
 * with a dual-handle range slider synced to numeric inputs when duration is known.
 */
export function VideoTrimSettingsForm({
	settings,
	maxDuration,
	errors,
	onChange,
}: VideoTrimSettingsFormProps) {
	const start = settings.startSeconds ?? 0;
	const end = settings.endSeconds ?? maxDuration ?? undefined;
	const selectedClipSeconds =
		end != null && end > start ? Math.max(0, end - start) : null;

	return (
		<fieldset className="frame-settings">
			<legend>Trim settings</legend>
			{maxDuration != null && maxDuration > 0 && (
				<>
					<p className="settings-hint">
						Media duration: {maxDuration.toFixed(1)}s
						{selectedClipSeconds != null &&
							` · Selected clip: ${selectedClipSeconds.toFixed(1)}s`}
					</p>
					<DualRangeSlider
						min={0}
						max={maxDuration}
						step={0.1}
						startValue={start}
						endValue={end ?? maxDuration}
						startLabel="Trim start slider"
						endLabel="Trim end slider"
						onChangeStart={(value) =>
							onChange({
								...settings,
								startSeconds: Number(value.toFixed(1)),
							})
						}
						onChangeEnd={(value) =>
							onChange({
								...settings,
								endSeconds:
									value >= maxDuration
										? undefined
										: Number(value.toFixed(1)),
							})
						}
					/>
				</>
			)}
			<div className="settings-field">
				<label htmlFor="trim-start">Start time (seconds)</label>
				<input
					id="trim-start"
					type="number"
					min="0"
					max={maxDuration ?? undefined}
					step="0.1"
					aria-invalid={Boolean(errors.startSeconds)}
					aria-describedby={
						errors.startSeconds ? 'trim-start-error' : undefined
					}
					value={settings.startSeconds ?? 0}
					onChange={(event) =>
						onChange({
							...settings,
							startSeconds:
								event.target.value === ''
									? undefined
									: Number(event.target.value),
						})
					}
				/>
				{errors.startSeconds && (
					<span
						id="trim-start-error"
						className="field-error"
						role="alert"
					>
						{errors.startSeconds}
					</span>
				)}
			</div>
			<div className="settings-field">
				<label htmlFor="trim-end">End time (seconds)</label>
				<input
					id="trim-end"
					type="number"
					min="0.1"
					max={maxDuration ?? undefined}
					step="0.1"
					placeholder={
						maxDuration != null
							? `${maxDuration.toFixed(1)} (End of video)`
							: 'End of video'
					}
					aria-invalid={Boolean(errors.endSeconds)}
					aria-describedby={
						errors.endSeconds ? 'trim-end-error' : undefined
					}
					value={settings.endSeconds ?? ''}
					onChange={(event) =>
						onChange({
							...settings,
							endSeconds:
								event.target.value === ''
									? undefined
									: Number(event.target.value),
						})
					}
				/>
				{errors.endSeconds && (
					<span
						id="trim-end-error"
						className="field-error"
						role="alert"
					>
						{errors.endSeconds}
					</span>
				)}
			</div>
			<div className="settings-field">
				<label htmlFor="trim-lossless">Cutting mode</label>
				<select
					id="trim-lossless"
					value={
						settings.losslessCopy !== false ? 'copy' : 'reencode'
					}
					onChange={(event) =>
						onChange({
							...settings,
							losslessCopy: event.target.value === 'copy',
						})
					}
				>
					<option value="copy">Fast lossless (stream copy)</option>
					<option value="reencode">Frame-accurate (re-encode)</option>
				</select>
			</div>
		</fieldset>
	);
}
