import type {
	CropAspectRatio,
	VideoResizeMode,
	VideoResizeSettings,
} from '../../../shared/media-contract';
import type { VideoResizeSettingsErrors } from '../../types/workflow';

/** Props for {@link VideoResizeSettingsForm}. */
export interface VideoResizeSettingsFormProps {
	/** Current video resize/crop parameters. */
	settings: VideoResizeSettings;
	/** Known source resolution (`WIDTHxHEIGHT`), or `null` if unavailable. */
	sourceResolution: string | null;
	/** Per-field validation messages. */
	errors: VideoResizeSettingsErrors;
	/** Updates the video resize/crop settings object. */
	onChange: (next: VideoResizeSettings) => void;
}

const parseResolution = (
	resolution: string | null,
): { width: number; height: number } | null => {
	if (!resolution) return null;
	const match = resolution.match(/^(\d+)x(\d+)$/i);
	if (!match) return null;
	return { width: Number(match[1]), height: Number(match[2]) };
};

const ASPECT_RATIOS: Record<
	Exclude<CropAspectRatio, 'custom'>,
	[number, number]
> = {
	'16:9': [16, 9],
	'4:3': [4, 3],
	'1:1': [1, 1],
	'9:16': [9, 16],
};

/**
 * Form fieldset for configuring video scaling dimensions or aspect-ratio/custom cropping,
 * with source resolution presets and live crop/aspect-ratio previews.
 */
export function VideoResizeSettingsForm({
	settings,
	sourceResolution,
	errors,
	onChange,
}: VideoResizeSettingsFormProps) {
	const isCrop = settings.mode === 'crop';
	const isCustomCrop = isCrop && settings.aspectRatio === 'custom';
	const source = parseResolution(sourceResolution);

	const cropPreview = (() => {
		if (!isCrop || !source) return null;
		const ratio = settings.aspectRatio ?? '16:9';
		if (ratio === 'custom') return null;
		const [rw, rh] = ASPECT_RATIOS[ratio];
		const outW = Math.floor(
			Math.min(source.width, (source.height * rw) / rh),
		);
		const outH = Math.floor(
			Math.min(source.height, (source.width * rh) / rw),
		);
		return `${outW}×${outH}`;
	})();

	const evenScale = (factor: number) => {
		if (!source) return undefined;
		return Math.max(16, Math.round((source.width * factor) / 2) * 2);
	};

	return (
		<fieldset className="frame-settings">
			<legend>Resize / crop settings</legend>
			{source && (
				<p className="settings-hint">
					Source resolution: {source.width}×{source.height}
					{cropPreview && ` · Resulting crop: ${cropPreview}`}
				</p>
			)}
			<div className="settings-field">
				<label htmlFor="resize-mode">Operation</label>
				<select
					id="resize-mode"
					value={settings.mode}
					onChange={(event) =>
						onChange({
							...settings,
							mode: event.target.value as VideoResizeMode,
						})
					}
				>
					<option value="resize">Resize / scale</option>
					<option value="crop">Crop</option>
				</select>
			</div>

			{!isCrop ? (
				<>
					{source && (
						<div className="settings-field">
							<span className="field-label">Quick scale</span>
							<div className="preset-row">
								<button
									type="button"
									onClick={() =>
										onChange({
											...settings,
											width: evenScale(0.75),
											height: undefined,
										})
									}
								>
									75%
								</button>
								<button
									type="button"
									onClick={() =>
										onChange({
											...settings,
											width: evenScale(0.5),
											height: undefined,
										})
									}
								>
									50%
								</button>
								<button
									type="button"
									onClick={() =>
										onChange({
											...settings,
											width: 1280,
											height: undefined,
										})
									}
								>
									720p
								</button>
								<button
									type="button"
									onClick={() =>
										onChange({
											...settings,
											width: 854,
											height: undefined,
										})
									}
								>
									480p
								</button>
							</div>
						</div>
					)}
					<div className="settings-field">
						<label htmlFor="resize-width">Width (px)</label>
						<input
							id="resize-width"
							type="number"
							min="16"
							step="2"
							placeholder="Auto"
							aria-invalid={Boolean(errors.width)}
							aria-describedby={
								errors.width ? 'resize-width-error' : undefined
							}
							value={settings.width ?? ''}
							onChange={(event) =>
								onChange({
									...settings,
									width:
										event.target.value === ''
											? undefined
											: Number(event.target.value),
								})
							}
						/>
						{errors.width && (
							<span
								id="resize-width-error"
								className="field-error"
								role="alert"
							>
								{errors.width}
							</span>
						)}
					</div>
					<div className="settings-field">
						<label htmlFor="resize-height">Height (px)</label>
						<input
							id="resize-height"
							type="number"
							min="16"
							step="2"
							placeholder="Auto"
							aria-invalid={Boolean(errors.height)}
							aria-describedby={
								errors.height
									? 'resize-height-error'
									: undefined
							}
							value={settings.height ?? ''}
							onChange={(event) =>
								onChange({
									...settings,
									height:
										event.target.value === ''
											? undefined
											: Number(event.target.value),
								})
							}
						/>
						{errors.height && (
							<span
								id="resize-height-error"
								className="field-error"
								role="alert"
							>
								{errors.height}
							</span>
						)}
					</div>
				</>
			) : (
				<>
					<div className="settings-field">
						<label htmlFor="crop-aspect">Aspect ratio</label>
						<select
							id="crop-aspect"
							value={settings.aspectRatio ?? '16:9'}
							onChange={(event) =>
								onChange({
									...settings,
									aspectRatio: event.target
										.value as CropAspectRatio,
								})
							}
						>
							<option value="16:9">16:9 (Widescreen)</option>
							<option value="4:3">4:3 (Classic)</option>
							<option value="1:1">1:1 (Square)</option>
							<option value="9:16">9:16 (Vertical)</option>
							<option value="custom">Custom crop box</option>
						</select>
					</div>
					{isCustomCrop && (
						<>
							<div className="settings-field">
								<label htmlFor="crop-width">
									Crop width (px)
								</label>
								<input
									id="crop-width"
									type="number"
									min="16"
									max={source?.width}
									aria-invalid={Boolean(errors.cropWidth)}
									aria-describedby={
										errors.cropWidth
											? 'crop-width-error'
											: undefined
									}
									value={settings.cropWidth ?? ''}
									onChange={(event) =>
										onChange({
											...settings,
											cropWidth:
												event.target.value === ''
													? undefined
													: Number(
															event.target.value,
														),
										})
									}
								/>
								{errors.cropWidth && (
									<span
										id="crop-width-error"
										className="field-error"
										role="alert"
									>
										{errors.cropWidth}
									</span>
								)}
							</div>
							<div className="settings-field">
								<label htmlFor="crop-height">
									Crop height (px)
								</label>
								<input
									id="crop-height"
									type="number"
									min="16"
									max={source?.height}
									aria-invalid={Boolean(errors.cropHeight)}
									aria-describedby={
										errors.cropHeight
											? 'crop-height-error'
											: undefined
									}
									value={settings.cropHeight ?? ''}
									onChange={(event) =>
										onChange({
											...settings,
											cropHeight:
												event.target.value === ''
													? undefined
													: Number(
															event.target.value,
														),
										})
									}
								/>
								{errors.cropHeight && (
									<span
										id="crop-height-error"
										className="field-error"
										role="alert"
									>
										{errors.cropHeight}
									</span>
								)}
							</div>
							<div className="settings-field">
								<label htmlFor="crop-x">Offset X (px)</label>
								<input
									id="crop-x"
									type="number"
									min="0"
									max={source?.width}
									aria-invalid={Boolean(errors.cropX)}
									aria-describedby={
										errors.cropX
											? 'crop-x-error'
											: undefined
									}
									value={settings.cropX ?? 0}
									onChange={(event) =>
										onChange({
											...settings,
											cropX:
												event.target.value === ''
													? undefined
													: Number(
															event.target.value,
														),
										})
									}
								/>
								{errors.cropX && (
									<span
										id="crop-x-error"
										className="field-error"
										role="alert"
									>
										{errors.cropX}
									</span>
								)}
							</div>
							<div className="settings-field">
								<label htmlFor="crop-y">Offset Y (px)</label>
								<input
									id="crop-y"
									type="number"
									min="0"
									max={source?.height}
									aria-invalid={Boolean(errors.cropY)}
									aria-describedby={
										errors.cropY
											? 'crop-y-error'
											: undefined
									}
									value={settings.cropY ?? 0}
									onChange={(event) =>
										onChange({
											...settings,
											cropY:
												event.target.value === ''
													? undefined
													: Number(
															event.target.value,
														),
										})
									}
								/>
								{errors.cropY && (
									<span
										id="crop-y-error"
										className="field-error"
										role="alert"
									>
										{errors.cropY}
									</span>
								)}
							</div>
						</>
					)}
				</>
			)}
		</fieldset>
	);
}
