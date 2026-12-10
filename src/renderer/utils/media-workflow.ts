import type {
	AudioReplaceSettings,
	FrameSettings,
	MediaDescriptor,
	VideoCompressSettings,
	VideoResizeSettings,
	VideoSubtitlesSettings,
	VideoTranscodeSettings,
	VideoTrimSettings,
	VideoWatermarkSettings,
} from '../../shared/media-contract';
import type {
	Action,
	ActionCategory,
	AudioReplaceSettingsErrors,
	AvailableActionCard,
	FrameSettingsErrors,
	VideoCompressSettingsErrors,
	VideoResizeSettingsErrors,
	VideoSubtitlesSettingsErrors,
	VideoTranscodeSettingsErrors,
	VideoTrimSettingsErrors,
	VideoWatermarkSettingsErrors,
} from '../types/workflow';

/** Display labels for the three vertical workflow stages. */
export const STAGE_NAMES = [
	'Media',
	'Choose extraction',
	'Configure and run',
] as const;

/** Implemented extraction and processing actions presented at the start of the action carousel. */
export const AVAILABLE_ACTIONS: AvailableActionCard[] = [
	{
		key: 'audio',
		title: 'Extract audio',
		text: 'Extract audio to MP3, AAC, WAV, FLAC, or OGG.',
		reqMediaTarget: 'both',
		category: 'audio',
	},
	{
		key: 'frames',
		title: 'Extract frames',
		text: 'Create numbered JPG, PNG, or WebP frames in a chosen folder.',
		reqMediaTarget: 'video',
		category: 'frames',
	},
	{
		key: 'audio-replace',
		title: 'Replace / mix audio',
		text: 'Replace or mix the video audio track with another audio file.',
		reqMediaTarget: 'video',
		category: 'audio',
	},
	{
		key: 'audio-mute',
		title: 'Remove audio (Mute)',
		text: 'Strip the audio stream without re-encoding video.',
		reqMediaTarget: 'both',
		category: 'audio',
	},
	{
		key: 'cover',
		title: 'Extract cover',
		text: 'Extract embedded cover art as a JPG image.',
		reqMediaTarget: 'cover',
		category: 'frames',
	},
	{
		key: 'media-trim',
		title: 'Trim / cut clip',
		text: 'Extract a time range with optional lossless stream copy.',
		reqMediaTarget: 'none',
		category: 'video',
	},
	{
		key: 'video-compress',
		title: 'Compress / optimize',
		text: 'Reduce file size using quality presets or a target size.',
		reqMediaTarget: 'video',
		category: 'video',
	},
	{
		key: 'video-resize',
		title: 'Resize / crop',
		text: 'Scale video dimensions or crop to standard aspect ratios.',
		reqMediaTarget: 'video',
		category: 'video',
	},
	{
		key: 'video-transcode',
		title: 'Convert format / transcode',
		text: 'Convert between MP4, WebM, MKV, MOV, and animated GIF.',
		reqMediaTarget: 'video',
		category: 'video',
	},
	{
		key: 'audio-transcode',
		title: 'Convert audio format',
		text: 'Re-encode an audio-only file as MP3, AAC, WAV, FLAC, or OGG.',
		reqMediaTarget: 'audio-only',
		category: 'audio',
	},
	{
		key: 'video-watermark',
		title: 'Add watermark',
		text: 'Overlay an image or text watermark with position and opacity.',
		reqMediaTarget: 'video',
		category: 'overlays',
	},
	{
		key: 'video-subtitles',
		title: 'Burn / add subtitles',
		text: 'Burn .srt / .ass subtitles into video or embed as a soft track.',
		reqMediaTarget: 'video',
		category: 'overlays',
	},
];

/** Upcoming actions shown as disabled placeholders in the action carousel. */
export const PLACEHOLDER_ACTIONS: Array<[string, string, ActionCategory]> = [];

/** Display labels for roadmap capability groups. */
export const ACTION_CATEGORY_LABELS: Record<ActionCategory, string> = {
	audio: 'Audio',
	video: 'Video & Format',
	frames: 'Frames & Images',
	overlays: 'Overlays & Filters',
};

/**
 * Checks whether an action is supported for the given inspected media.
 *
 * @param actionKey - Candidate workflow action.
 * @param media - Inspected media descriptor, or `null` if none is selected.
 */
export const isActionAvailable = (
	actionKey: Action,
	media: MediaDescriptor | null,
): boolean => {
	if (!media) return false;
	const reqMediaTarget = AVAILABLE_ACTIONS.find(
		(card) => card.key === actionKey,
	)?.reqMediaTarget;

	if (!reqMediaTarget) return false;
	if (reqMediaTarget === 'none') {
		return media.audioCodec != null || media.videoCodec != null;
	} else if (reqMediaTarget === 'cover') {
		return media.hasCover;
	} else if (reqMediaTarget === 'audio') {
		return media.audioCodec != null;
	} else if (reqMediaTarget === 'audio-only') {
		return media.audioCodec != null && media.videoCodec == null;
	} else if (reqMediaTarget === 'video') {
		return media.videoCodec != null;
	} else if (reqMediaTarget === 'both') {
		return media.audioCodec != null && media.videoCodec != null;
	}
	return false;
};

/**
 * Converts inspected media metadata into labeled rows for the review panel.
 *
 * @param media - Inspected media descriptor returned by the main process.
 */
export const metadataRows = (
	media: MediaDescriptor,
): Array<[string, string]> => [
	['File name', media.name],
	[
		'Duration',
		media.durationSeconds == null
			? 'Not available'
			: `${media.durationSeconds.toFixed(1)} seconds`,
	],
	['Container', media.container ?? 'Not available'],
	['Video codec', media.videoCodec ?? 'Not available'],
	['Resolution', media.resolution ?? 'Not available'],
	['Audio codec', media.audioCodec ?? 'Not available'],
	['Audio bitrate', media.audioBitrate ?? 'Not available'],
	['Cover art', media.hasCover ? 'Available' : 'Not available'],
];

/**
 * Computes field-level validation errors for the current JPG extraction settings.
 *
 * @param settings - Frame extraction options supplied by the user.
 * @param mediaDuration - Known input duration in seconds, or `null` if unavailable.
 */
export const frameSettingsError = (
	settings: FrameSettings,
	mediaDuration: number | null,
): FrameSettingsErrors => {
	const { startSeconds, durationSeconds, size, samplingMode, samplingValue } =
		settings;
	const errors: FrameSettingsErrors = {};

	if (
		startSeconds != null &&
		(!Number.isFinite(startSeconds) || startSeconds < 0)
	) {
		errors.startSeconds = 'Start time must be zero or a positive number.';
	}
	if (
		durationSeconds != null &&
		(!Number.isFinite(durationSeconds) || durationSeconds <= 0)
	) {
		errors.durationSeconds = 'Duration must be a positive number.';
	}
	// FFmpeg cannot seek past or at the exact end of the input stream.
	if (
		mediaDuration != null &&
		startSeconds != null &&
		startSeconds >= mediaDuration
	) {
		errors.startSeconds =
			'Start time must be shorter than the media duration.';
	}
	if (
		mediaDuration != null &&
		durationSeconds != null &&
		(startSeconds ?? 0) + durationSeconds > mediaDuration
	) {
		errors.durationSeconds =
			'Start time plus duration cannot exceed the media duration.';
	}
	if (size && !/^[1-9]\d{1,4}x[1-9]\d{1,4}$/i.test(size)) {
		errors.size =
			'Output size must use positive WIDTHxHEIGHT values, for example 1280x720.';
	}
	if (!samplingMode) {
		errors.samplingMode = 'Choose a JPG sampling mode.';
	}
	if (
		samplingValue == null ||
		!Number.isFinite(samplingValue) ||
		samplingValue <= 0
	) {
		errors.samplingValue = 'Sampling value must be a positive number.';
	}
	if (
		samplingMode === 'percentage' &&
		samplingValue != null &&
		samplingValue > 100
	) {
		errors.samplingValue = 'Percentage sampling must be between 0 and 100.';
	}
	// Percentage mode requires a known duration to map percentages to timestamps.
	if (
		samplingMode === 'percentage' &&
		samplingValue != null &&
		samplingValue > 0 &&
		samplingValue <= 100 &&
		(mediaDuration == null || mediaDuration <= 0)
	) {
		errors.samplingValue =
			'Percentage sampling requires a known media duration.';
	}
	return errors;
};

/**
 * Computes field-level validation errors for audio replacement/mixing settings.
 *
 * @param settings - Audio replacement/mixing options supplied by the user.
 * @param hasSourceAudio - Whether the source video contains an audio track.
 */
export const audioReplaceSettingsError = (
	settings: AudioReplaceSettings,
	hasSourceAudio: boolean,
): AudioReplaceSettingsErrors => {
	const errors: AudioReplaceSettingsErrors = {};
	if (!settings.audioPath) {
		errors.audioPath = 'Choose an audio file.';
	}
	if (settings.mode === 'mix' && !hasSourceAudio) {
		errors.mode =
			'Mixing requires a source video with an existing audio track.';
	}
	if (
		settings.offsetSeconds != null &&
		(!Number.isFinite(settings.offsetSeconds) || settings.offsetSeconds < 0)
	) {
		errors.offsetSeconds = 'Offset must be zero or a positive number.';
	}
	return errors;
};

/** Computes field-level validation errors for video transcoding settings. */
export const videoTranscodeSettingsError = (
	settings: VideoTranscodeSettings,
): VideoTranscodeSettingsErrors => {
	const errors: VideoTranscodeSettingsErrors = {};
	if (
		settings.resolution &&
		!/^[1-9]\d{1,4}x[1-9]\d{1,4}$/i.test(settings.resolution)
	) {
		errors.resolution =
			'Resolution must use WIDTHxHEIGHT, for example 1280x720.';
	}
	if (
		settings.crf != null &&
		(!Number.isFinite(settings.crf) ||
			settings.crf < 0 ||
			settings.crf > 51)
	) {
		errors.crf = 'CRF must be between 0 and 51.';
	}
	if (
		settings.videoBitrate &&
		!/^[1-9]\d*[kKmM]?$/.test(settings.videoBitrate)
	) {
		errors.videoBitrate =
			'Video bitrate must be a positive rate, for example 2500k.';
	}
	return errors;
};

/** Computes field-level validation errors for video trim settings. */
export const videoTrimSettingsError = (
	settings: VideoTrimSettings,
	mediaDuration: number | null,
): VideoTrimSettingsErrors => {
	const errors: VideoTrimSettingsErrors = {};
	const start = settings.startSeconds ?? 0;
	if (!Number.isFinite(start) || start < 0) {
		errors.startSeconds = 'Start time must be zero or a positive number.';
	} else if (mediaDuration != null && start >= mediaDuration) {
		errors.startSeconds =
			'Start time must be shorter than the media duration.';
	}
	if (settings.endSeconds != null) {
		if (
			!Number.isFinite(settings.endSeconds) ||
			settings.endSeconds <= start
		) {
			errors.endSeconds = 'End time must be greater than start time.';
		} else if (
			mediaDuration != null &&
			settings.endSeconds > mediaDuration
		) {
			errors.endSeconds = 'End time cannot exceed the media duration.';
		}
	}
	return errors;
};

/** Computes field-level validation errors for video resize/crop settings. */
export const videoResizeSettingsError = (
	settings: VideoResizeSettings,
): VideoResizeSettingsErrors => {
	const errors: VideoResizeSettingsErrors = {};
	if (settings.mode === 'resize') {
		if (settings.width == null && settings.height == null) {
			errors.width = 'Specify width or height.';
		}
		if (
			settings.width != null &&
			(!Number.isInteger(settings.width) ||
				settings.width < 16 ||
				settings.width > 16384)
		) {
			errors.width = 'Width must be an integer between 16 and 16384.';
		}
		if (
			settings.height != null &&
			(!Number.isInteger(settings.height) ||
				settings.height < 16 ||
				settings.height > 16384)
		) {
			errors.height = 'Height must be an integer between 16 and 16384.';
		}
	} else if (settings.aspectRatio === 'custom') {
		if (
			settings.cropWidth == null ||
			!Number.isInteger(settings.cropWidth) ||
			settings.cropWidth < 16
		) {
			errors.cropWidth = 'Crop width must be at least 16 pixels.';
		}
		if (
			settings.cropHeight == null ||
			!Number.isInteger(settings.cropHeight) ||
			settings.cropHeight < 16
		) {
			errors.cropHeight = 'Crop height must be at least 16 pixels.';
		}
		if (
			settings.cropX != null &&
			(!Number.isInteger(settings.cropX) || settings.cropX < 0)
		) {
			errors.cropX = 'Offset X must be zero or a positive integer.';
		}
		if (
			settings.cropY != null &&
			(!Number.isInteger(settings.cropY) || settings.cropY < 0)
		) {
			errors.cropY = 'Offset Y must be zero or a positive integer.';
		}
	}
	return errors;
};

/** Computes field-level validation errors for video compression settings. */
export const videoCompressSettingsError = (
	settings: VideoCompressSettings,
	mediaDuration: number | null,
): VideoCompressSettingsErrors => {
	const errors: VideoCompressSettingsErrors = {};
	if (settings.mode === 'targetSize') {
		if (
			settings.targetSizeMb == null ||
			!Number.isFinite(settings.targetSizeMb) ||
			settings.targetSizeMb <= 0
		) {
			errors.targetSizeMb =
				'Target size must be a positive number in MB.';
		} else if (mediaDuration == null || mediaDuration <= 0) {
			errors.targetSizeMb =
				'Target size compression requires a known media duration.';
		}
	}
	return errors;
};

/** Computes field-level validation errors for watermark overlay settings. */
export const videoWatermarkSettingsError = (
	settings: VideoWatermarkSettings,
): VideoWatermarkSettingsErrors => {
	const errors: VideoWatermarkSettingsErrors = {};
	if (settings.mode === 'image') {
		if (!settings.imagePath) {
			errors.imagePath = 'Choose a watermark image.';
		}
		if (
			settings.scalePercent != null &&
			(!Number.isFinite(settings.scalePercent) ||
				settings.scalePercent < 5 ||
				settings.scalePercent > 200)
		) {
			errors.scalePercent = 'Scale must be between 5% and 200%.';
		}
	} else {
		if (!settings.text || !settings.text.trim()) {
			errors.text = 'Enter watermark text.';
		}
		if (
			settings.fontSize != null &&
			(!Number.isFinite(settings.fontSize) ||
				settings.fontSize < 8 ||
				settings.fontSize > 200)
		) {
			errors.fontSize = 'Font size must be between 8 and 200.';
		}
	}
	if (
		settings.opacity != null &&
		(!Number.isFinite(settings.opacity) ||
			settings.opacity < 0.1 ||
			settings.opacity > 1)
	) {
		errors.opacity = 'Opacity must be between 0.1 and 1.0.';
	}
	return errors;
};

/** Computes field-level validation errors for subtitle settings. */
export const videoSubtitlesSettingsError = (
	settings: VideoSubtitlesSettings,
	container: string | null,
): VideoSubtitlesSettingsErrors => {
	const errors: VideoSubtitlesSettingsErrors = {};
	if (!settings.subtitlePath) {
		errors.subtitlePath = 'Choose a subtitle file (.srt, .ass, .vtt).';
	}
	if (settings.mode === 'soft' && container === 'webm') {
		errors.mode =
			'WebM does not support soft subtitle tracks; use burn-in mode.';
	}
	return errors;
};

/**
 * Checks whether vertical stage arrow navigation should yield to an interactive control.
 *
 * @param target - Event target from a `keydown` event.
 */
export const isNonNavigationTarget = (target: EventTarget | null): boolean =>
	target instanceof HTMLElement &&
	Boolean(
		target.closest(
			'button, input, select, textarea, a, [contenteditable="true"], [role="dialog"]',
		),
	);

/**
 * Checks whether horizontal arrow keys are reserved for text editing or modal interaction.
 *
 * @param target - Event target from a `keydown` event.
 */
export const isEditableTarget = (target: EventTarget | null): boolean =>
	target instanceof HTMLElement &&
	Boolean(
		target.closest(
			'input, select, textarea, [contenteditable="true"], [role="dialog"]',
		),
	);

/** Creates a fresh opaque ID used to correlate destination selection and extraction IPC. */
export const createJobId = (): string =>
	`job-${crypto.randomUUID?.() ?? `${Date.now()}${Math.random()}`}`;
