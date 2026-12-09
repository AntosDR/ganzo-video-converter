import type {
	VideoWatermarkSettings,
	WatermarkMode,
	WatermarkPosition,
} from '../../../shared/media-contract';
import type { VideoWatermarkSettingsErrors } from '../../types/workflow';

/** Props for {@link VideoWatermarkSettingsForm}. */
export interface VideoWatermarkSettingsFormProps {
	/** Current watermark overlay parameters. */
	settings: VideoWatermarkSettings;
	/** Display name of the selected watermark image, if any. */
	imageFileName: string;
	/** Per-field validation messages. */
	errors: VideoWatermarkSettingsErrors;
	/** Opens the native picker for a watermark image. */
	onSelectImageFile: () => void | Promise<void>;
	/** Updates the watermark settings object. */
	onChange: (next: VideoWatermarkSettings) => void;
}

/**
 * Form fieldset for configuring an image or text watermark overlay with
 * position, scale/font size, and opacity controls.
 */
export function VideoWatermarkSettingsForm({
	settings,
	imageFileName,
	errors,
	onSelectImageFile,
	onChange,
}: VideoWatermarkSettingsFormProps) {
	return (
		<fieldset className="frame-settings">
			<legend>Watermark settings</legend>
			<div className="settings-field">
				<label htmlFor="watermark-mode">Watermark type</label>
				<select
					id="watermark-mode"
					value={settings.mode}
					onChange={(event) =>
						onChange({
							...settings,
							mode: event.target.value as WatermarkMode,
						})
					}
				>
					<option value="text">Text watermark</option>
					<option value="image">Image watermark</option>
				</select>
			</div>

			{settings.mode === 'image' ? (
				<>
					<div className="settings-field">
						<span className="field-label">Watermark image</span>
						<div className="button-row">
							<button
								id="watermark-image-btn"
								type="button"
								onClick={() => void onSelectImageFile()}
								aria-describedby={
									errors.imagePath
										? 'watermark-image-error'
										: undefined
								}
							>
								{imageFileName
									? 'Change image'
									: 'Choose image file'}
							</button>
							{imageFileName && (
								<span className="output-path">
									{imageFileName}
								</span>
							)}
						</div>
						{errors.imagePath && (
							<span
								id="watermark-image-error"
								className="field-error"
								role="alert"
							>
								{errors.imagePath}
							</span>
						)}
					</div>
					<div className="settings-field">
						<label htmlFor="watermark-scale">Scale (%)</label>
						<input
							id="watermark-scale"
							type="number"
							min="5"
							max="200"
							step="5"
							aria-invalid={Boolean(errors.scalePercent)}
							aria-describedby={
								errors.scalePercent
									? 'watermark-scale-error'
									: undefined
							}
							value={settings.scalePercent ?? 100}
							onChange={(event) =>
								onChange({
									...settings,
									scalePercent:
										event.target.value === ''
											? undefined
											: Number(event.target.value),
								})
							}
						/>
						{errors.scalePercent && (
							<span
								id="watermark-scale-error"
								className="field-error"
								role="alert"
							>
								{errors.scalePercent}
							</span>
						)}
					</div>
				</>
			) : (
				<>
					<div className="settings-field">
						<label htmlFor="watermark-text">Watermark text</label>
						<input
							id="watermark-text"
							type="text"
							placeholder="e.g. © Ganzo"
							aria-invalid={Boolean(errors.text)}
							aria-describedby={
								errors.text ? 'watermark-text-error' : undefined
							}
							value={settings.text ?? ''}
							onChange={(event) =>
								onChange({
									...settings,
									text: event.target.value,
								})
							}
						/>
						{errors.text && (
							<span
								id="watermark-text-error"
								className="field-error"
								role="alert"
							>
								{errors.text}
							</span>
						)}
					</div>
					<div className="settings-field">
						<label htmlFor="watermark-fontsize">
							Font size (px)
						</label>
						<input
							id="watermark-fontsize"
							type="number"
							min="8"
							max="200"
							aria-invalid={Boolean(errors.fontSize)}
							aria-describedby={
								errors.fontSize
									? 'watermark-fontsize-error'
									: undefined
							}
							value={settings.fontSize ?? 32}
							onChange={(event) =>
								onChange({
									...settings,
									fontSize:
										event.target.value === ''
											? undefined
											: Number(event.target.value),
								})
							}
						/>
						{errors.fontSize && (
							<span
								id="watermark-fontsize-error"
								className="field-error"
								role="alert"
							>
								{errors.fontSize}
							</span>
						)}
					</div>
				</>
			)}

			<div className="settings-field">
				<label htmlFor="watermark-position">Position</label>
				<select
					id="watermark-position"
					value={settings.position ?? 'bottom-right'}
					onChange={(event) =>
						onChange({
							...settings,
							position: event.target.value as WatermarkPosition,
						})
					}
				>
					<option value="top-left">Top left</option>
					<option value="top-right">Top right</option>
					<option value="bottom-left">Bottom left</option>
					<option value="bottom-right">Bottom right</option>
					<option value="center">Center</option>
				</select>
			</div>
			<div className="settings-field">
				<label htmlFor="watermark-opacity">Opacity (0.1–1.0)</label>
				<input
					id="watermark-opacity"
					type="number"
					min="0.1"
					max="1"
					step="0.1"
					aria-invalid={Boolean(errors.opacity)}
					aria-describedby={
						errors.opacity ? 'watermark-opacity-error' : undefined
					}
					value={settings.opacity ?? 0.8}
					onChange={(event) =>
						onChange({
							...settings,
							opacity:
								event.target.value === ''
									? undefined
									: Number(event.target.value),
						})
					}
				/>
				{errors.opacity && (
					<span
						id="watermark-opacity-error"
						className="field-error"
						role="alert"
					>
						{errors.opacity}
					</span>
				)}
			</div>
		</fieldset>
	);
}
