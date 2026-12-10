import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { dialog, BrowserWindow, shell, WebContents } from 'electron';
import {
	AudioBitrate,
	AudioExtractSettings,
	AudioFormat,
	AudioReplaceSettings,
	AudioSampleRate,
	CropAspectRatio,
	ExtractionKind,
	ExtractionResult,
	FrameFormat,
	FrameSettings,
	MediaDescriptor,
	SelectedAudioFile,
	StartExtractionRequest,
	VideoCodecOption,
	VideoCompressSettings,
	VideoContainer,
	VideoResizeSettings,
	VideoSubtitlesSettings,
	VideoTranscodeSettings,
	VideoTrimSettings,
	VideoWatermarkSettings,
	WatermarkPosition,
} from '../shared/media-contract';

const VIDEO_EXTENSIONS = new Set([
	'webm',
	'mkv',
	'flv',
	'vob',
	'ogv',
	'ogg',
	'gif',
	'gifv',
	'mng',
	'avi',
	'mts',
	'm2ts',
	'ts',
	'mov',
	'qt',
	'wmv',
	'yuv',
	'rm',
	'rmvb',
	'viv',
	'asf',
	'amv',
	'mp4',
	'm4p',
	'm4v',
	'mpg',
	'mp2',
	'mpeg',
	'mpe',
	'mpv',
	'm2v',
	'svi',
	'3gp',
	'3g2',
	'mxf',
	'roq',
	'nsv',
	'f4v',
	'f4p',
	'f4a',
	'f4b',
]);
const AUDIO_EXTENSIONS = new Set([
	'3gp',
	'aa',
	'aac',
	'aax',
	'act',
	'aiff',
	'alac',
	'amr',
	'ape',
	'au',
	'awb',
	'dss',
	'dvf',
	'flac',
	'gsm',
	'iklax',
	'ivs',
	'm4a',
	'm4b',
	'm4p',
	'mmf',
	'mp3',
	'mpc',
	'msv',
	'nmf',
	'ogg',
	'oga',
	'mogg',
	'opus',
	'org',
	'ra',
	'rm',
	'raw',
	'rf64',
	'sln',
	'tta',
	'voc',
	'vox',
	'wav',
	'wma',
	'wv',
	'webm',
	'8svx',
	'cda',
]);

const AUDIO_FORMAT_INFO: Record<
	AudioFormat,
	{ label: string; codec: string; lossy: boolean }
> = {
	mp3: { label: 'MP3 audio', codec: 'libmp3lame', lossy: true },
	aac: { label: 'AAC audio', codec: 'aac', lossy: true },
	wav: { label: 'WAV audio', codec: 'pcm_s16le', lossy: false },
	flac: { label: 'FLAC audio', codec: 'flac', lossy: false },
	ogg: { label: 'OGG audio', codec: 'libvorbis', lossy: true },
};

const VALID_BITRATES = new Set<AudioBitrate>(['128k', '192k', '256k', '320k']);
const VALID_SAMPLE_RATES = new Set<AudioSampleRate>([44100, 48000]);
const VALID_FRAME_FORMATS = new Set<FrameFormat>(['jpg', 'png', 'webp']);
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'bmp']);
const SUBTITLE_EXTENSIONS = new Set(['srt', 'ass', 'ssa', 'vtt']);

const VIDEO_CONTAINER_INFO: Record<
	VideoContainer,
	{
		label: string;
		defaultCodec: VideoCodecOption | null;
		allowedCodecs: Set<VideoCodecOption>;
		audioCodec: string | null;
	}
> = {
	mp4: {
		label: 'MP4 video',
		defaultCodec: 'libx264',
		allowedCodecs: new Set(['libx264', 'libx265']),
		audioCodec: 'aac',
	},
	mkv: {
		label: 'MKV video',
		defaultCodec: 'libx264',
		allowedCodecs: new Set(['libx264', 'libx265', 'libvpx', 'libvpx-vp9']),
		audioCodec: 'aac',
	},
	mov: {
		label: 'MOV video',
		defaultCodec: 'libx264',
		allowedCodecs: new Set(['libx264', 'libx265']),
		audioCodec: 'aac',
	},
	webm: {
		label: 'WebM video',
		defaultCodec: 'libvpx-vp9',
		allowedCodecs: new Set(['libvpx', 'libvpx-vp9']),
		audioCodec: 'libopus',
	},
	gif: {
		label: 'Animated GIF',
		defaultCodec: null,
		allowedCodecs: new Set(),
		audioCodec: null,
	},
};

const CROP_ASPECT_RATIOS: Record<
	Exclude<CropAspectRatio, 'custom'>,
	[number, number]
> = {
	'16:9': [16, 9],
	'4:3': [4, 3],
	'1:1': [1, 1],
	'9:16': [9, 16],
};

type Job = {
	id: string;
	sender: WebContents;
	process: ChildProcessWithoutNullStreams;
	kind: ExtractionKind;
	outputs: string[];
	outputDirectory?: string;
	aborted: boolean;
	existingFrameFiles: Set<string>;
};

/**
 * Validates audio extraction settings against supported formats, bitrates, and sample rates.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateAudioExtractSettings(
	settings: AudioExtractSettings | undefined,
): string | null {
	if (
		!settings ||
		!settings.format ||
		!(settings.format in AUDIO_FORMAT_INFO)
	)
		return 'Choose a valid audio output format.';
	if (settings.bitrate != null && !VALID_BITRATES.has(settings.bitrate))
		return 'Choose a valid audio bitrate.';
	if (
		settings.sampleRate != null &&
		!VALID_SAMPLE_RATES.has(settings.sampleRate)
	)
		return 'Choose a valid audio sample rate.';
	return null;
}

/**
 * Validates audio replacement or mixing settings, including the secondary audio file path.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateAudioReplaceSettings(
	settings: AudioReplaceSettings | undefined,
	hasSourceAudio = true,
): string | null {
	if (!settings) return 'Audio replacement settings are required.';
	if (!settings.audioPath || typeof settings.audioPath !== 'string')
		return 'Choose an audio file to replace or mix.';
	const extension = path.extname(settings.audioPath).slice(1).toLowerCase();
	if (!AUDIO_EXTENSIONS.has(extension))
		return `Unsupported audio file type ".${extension || 'unknown'}".`;
	if (
		!fs.existsSync(settings.audioPath) ||
		!fs.statSync(settings.audioPath).isFile()
	)
		return 'The selected audio file does not exist or is not readable.';
	if (settings.mode !== 'replace' && settings.mode !== 'mix')
		return 'Choose replace or mix mode.';
	if (settings.mode === 'mix' && !hasSourceAudio)
		return 'Mixing requires a source video with an existing audio track.';
	if (
		settings.offsetSeconds != null &&
		(!Number.isFinite(settings.offsetSeconds) || settings.offsetSeconds < 0)
	)
		return 'Audio offset must be zero or a positive number.';
	return null;
}

/**
 * Validates video transcoding settings against supported containers, codecs, resolution, and quality.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateVideoTranscodeSettings(
	settings: VideoTranscodeSettings | undefined,
): string | null {
	if (
		!settings ||
		!settings.container ||
		!(settings.container in VIDEO_CONTAINER_INFO)
	)
		return 'Choose a valid output container.';
	const info = VIDEO_CONTAINER_INFO[settings.container];
	if (
		settings.videoCodec != null &&
		settings.container !== 'gif' &&
		!info.allowedCodecs.has(settings.videoCodec)
	)
		return `Codec "${settings.videoCodec}" is not supported for ${settings.container.toUpperCase()}.`;
	if (
		settings.resolution &&
		!/^[1-9]\d{1,4}x[1-9]\d{1,4}$/i.test(settings.resolution)
	)
		return 'Resolution must use WIDTHxHEIGHT, for example 1280x720.';
	if (
		settings.crf != null &&
		(!Number.isFinite(settings.crf) ||
			settings.crf < 0 ||
			settings.crf > 51)
	)
		return 'CRF must be between 0 and 51.';
	if (
		settings.videoBitrate &&
		!/^[1-9]\d*[kKmM]?$/.test(settings.videoBitrate)
	)
		return 'Video bitrate must be a positive rate, for example 2500k.';
	return null;
}

/**
 * Validates media trim settings against start/end times and known media duration.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateMediaTrimSettings(
	settings: VideoTrimSettings | undefined,
	mediaDuration?: number | null,
): string | null {
	if (!settings) return 'Trim settings are required.';
	const start = settings.startSeconds ?? 0;
	if (!Number.isFinite(start) || start < 0)
		return 'Start time must be zero or a positive number.';
	if (mediaDuration != null && start >= mediaDuration)
		return 'Start time must be shorter than the media duration.';
	if (settings.endSeconds != null) {
		if (
			!Number.isFinite(settings.endSeconds) ||
			settings.endSeconds <= start
		)
			return 'End time must be greater than start time.';
		if (mediaDuration != null && settings.endSeconds > mediaDuration)
			return 'End time cannot exceed the media duration.';
	}
	return null;
}

/**
 * Validates video resize or crop settings.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateVideoResizeSettings(
	settings: VideoResizeSettings | undefined,
): string | null {
	if (!settings || (settings.mode !== 'resize' && settings.mode !== 'crop'))
		return 'Choose resize or crop mode.';
	if (settings.mode === 'resize') {
		if (settings.width == null && settings.height == null)
			return 'Specify at least width or height.';
		if (
			settings.width != null &&
			(!Number.isInteger(settings.width) ||
				settings.width < 16 ||
				settings.width > 16384)
		)
			return 'Width must be an integer between 16 and 16384.';
		if (
			settings.height != null &&
			(!Number.isInteger(settings.height) ||
				settings.height < 16 ||
				settings.height > 16384)
		)
			return 'Height must be an integer between 16 and 16384.';
		return null;
	}
	const ratio = settings.aspectRatio ?? '16:9';
	if (ratio !== 'custom' && !(ratio in CROP_ASPECT_RATIOS))
		return 'Choose a valid crop aspect ratio.';
	if (ratio === 'custom') {
		if (
			settings.cropWidth == null ||
			!Number.isInteger(settings.cropWidth) ||
			settings.cropWidth < 16 ||
			settings.cropHeight == null ||
			!Number.isInteger(settings.cropHeight) ||
			settings.cropHeight < 16
		)
			return 'Custom crop width and height must be at least 16 pixels.';
		if (
			(settings.cropX != null &&
				(!Number.isInteger(settings.cropX) || settings.cropX < 0)) ||
			(settings.cropY != null &&
				(!Number.isInteger(settings.cropY) || settings.cropY < 0))
		)
			return 'Crop X and Y offsets must be zero or positive integers.';
	}
	return null;
}

/**
 * Validates video compression settings against quality presets or target file size.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateVideoCompressSettings(
	settings: VideoCompressSettings | undefined,
	mediaDuration?: number | null,
): string | null {
	if (
		!settings ||
		(settings.mode !== 'preset' && settings.mode !== 'targetSize')
	)
		return 'Choose a compression mode.';
	if (settings.mode === 'preset') {
		if (
			settings.preset &&
			settings.preset !== 'high' &&
			settings.preset !== 'balanced' &&
			settings.preset !== 'compact'
		)
			return 'Choose a valid compression preset.';
		return null;
	}
	if (
		settings.targetSizeMb == null ||
		!Number.isFinite(settings.targetSizeMb) ||
		settings.targetSizeMb <= 0
	)
		return 'Target size must be a positive number in MB.';
	if (mediaDuration == null || mediaDuration <= 0)
		return 'Target size compression requires a known media duration.';
	return null;
}

/**
 * Validates watermark overlay settings for image or text watermarks.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateVideoWatermarkSettings(
	settings: VideoWatermarkSettings | undefined,
): string | null {
	if (!settings || (settings.mode !== 'image' && settings.mode !== 'text'))
		return 'Choose image or text watermark mode.';
	if (settings.mode === 'image') {
		if (!settings.imagePath || typeof settings.imagePath !== 'string')
			return 'Choose a watermark image file.';
		const ext = path.extname(settings.imagePath).slice(1).toLowerCase();
		if (!IMAGE_EXTENSIONS.has(ext))
			return `Unsupported image type ".${ext || 'unknown'}".`;
		if (
			!fs.existsSync(settings.imagePath) ||
			!fs.statSync(settings.imagePath).isFile()
		)
			return 'The selected watermark image does not exist or is not readable.';
		if (
			settings.scalePercent != null &&
			(!Number.isFinite(settings.scalePercent) ||
				settings.scalePercent < 5 ||
				settings.scalePercent > 200)
		)
			return 'Scale must be between 5% and 200%.';
	} else {
		if (!settings.text || !settings.text.trim())
			return 'Enter watermark text.';
		if (
			settings.fontSize != null &&
			(!Number.isFinite(settings.fontSize) ||
				settings.fontSize < 8 ||
				settings.fontSize > 200)
		)
			return 'Font size must be between 8 and 200.';
	}
	if (
		settings.opacity != null &&
		(!Number.isFinite(settings.opacity) ||
			settings.opacity < 0.1 ||
			settings.opacity > 1)
	)
		return 'Opacity must be between 0.1 and 1.0.';
	return null;
}

/**
 * Validates subtitle burn-in or soft-track embedding settings.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateVideoSubtitlesSettings(
	settings: VideoSubtitlesSettings | undefined,
	container?: string | null,
): string | null {
	if (!settings) return 'Subtitle settings are required.';
	if (!settings.subtitlePath || typeof settings.subtitlePath !== 'string')
		return 'Choose a subtitle file (.srt, .ass, .vtt).';
	const ext = path.extname(settings.subtitlePath).slice(1).toLowerCase();
	if (!SUBTITLE_EXTENSIONS.has(ext))
		return `Unsupported subtitle file type ".${ext || 'unknown'}".`;
	if (
		!fs.existsSync(settings.subtitlePath) ||
		!fs.statSync(settings.subtitlePath).isFile()
	)
		return 'The selected subtitle file does not exist or is not readable.';
	if (settings.mode !== 'burn' && settings.mode !== 'soft')
		return 'Choose burn-in or soft-track mode.';
	if (settings.mode === 'soft' && container === 'webm')
		return 'WebM does not support soft subtitle tracks; use burn-in mode.';
	return null;
}

/**
 * Validates JPG extraction settings against their supported ranges.
 *
 * @returns A user-facing validation message, or `null` when the settings are valid.
 */
export function validateFrameSettings(
	settings: FrameSettings | undefined,
	mediaDuration?: number | null,
): string | null {
	if (!settings) return 'Frame settings are required.';
	if (settings.format != null && !VALID_FRAME_FORMATS.has(settings.format))
		return 'Choose a valid frame output format (JPG, PNG, or WebP).';
	if (
		settings.startSeconds != null &&
		(settings.startSeconds < 0 || !Number.isFinite(settings.startSeconds))
	)
		return 'Start time must be zero or a positive number.';
	if (
		settings.durationSeconds != null &&
		(settings.durationSeconds <= 0 ||
			!Number.isFinite(settings.durationSeconds))
	)
		return 'Duration must be a positive number.';
	if (settings.size && !/^\d{2,5}x\d{2,5}$/i.test(settings.size))
		return 'Output size must use WIDTHxHEIGHT, for example 1280x720.';
	if (settings.samplingMode) {
		if (
			settings.samplingValue == null ||
			!Number.isFinite(settings.samplingValue) ||
			settings.samplingValue <= 0
		)
			return 'Sampling value must be a positive number.';
	}
	if (
		settings.samplingMode === 'percentage' &&
		settings.samplingValue != null &&
		settings.samplingValue > 100
	)
		return 'Percentage sampling must be between 0 and 100.';
	if (
		settings.samplingMode === 'percentage' &&
		settings.samplingValue != null &&
		settings.samplingValue <= 100 &&
		settings.samplingValue > 0 &&
		(mediaDuration == null || mediaDuration <= 0)
	)
		return 'Percentage sampling requires a known media duration.';
	return null;
}

/** Type guard for opaque IDs accepted by extraction IPC handlers. */
export function isValidJobId(jobId: unknown): jobId is string {
	return typeof jobId === 'string' && /^job-[A-Za-z0-9_-]{4,80}$/.test(jobId);
}

/** Owns media selection, FFmpeg jobs, and their output destinations. */
export class MediaService {
	private selected: { path: string; metadata: MediaDescriptor } | null = null;
	private activeJob: Job | null = null;
	private pendingDestination: {
		jobId: string;
		kind: ExtractionKind;
		path: string;
	} | null = null;
	private completedJobs = new Map<
		string,
		{
			kind: Job['kind'];
			outputs: string[];
			directory?: string;
			sender: WebContents;
		}
	>();

	/** Creates the service using the resolved FFmpeg executable path. */
	constructor(private ffmpegPath: string) {}

	/** Returns the metadata for the currently selected media, if any. */
	getSelected() {
		return this.selected?.metadata ?? null;
	}

	/** Clears the media and destination selection when no extraction is running. */
	clearSelection() {
		if (this.activeJob)
			throw new Error('Cannot change media during extraction.');
		this.selected = null;
		this.pendingDestination = null;
	}

	/** Validates and probes an audio or video file, then stores its metadata. */
	async inspect(filePath: string): Promise<MediaDescriptor> {
		if (!filePath || typeof filePath !== 'string')
			throw new Error('No input file was provided.');
		const extension = path.extname(filePath).slice(1).toLowerCase();
		if (
			!VIDEO_EXTENSIONS.has(extension) &&
			!AUDIO_EXTENSIONS.has(extension)
		) {
			throw new Error(
				`Unsupported media type ".${extension || 'unknown'}".`,
			);
		}
		if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
			throw new Error(
				'The selected file does not exist or is not readable.',
			);
		}
		const fileSizeBytes = fs.statSync(filePath).size;

		const output = await this.runInspection(filePath);
		if (!output.ok)
			throw new Error(
				output.error || 'FFmpeg could not inspect this media.',
			);

		const durationMatch = output.text.match(
			/Duration:\s*(\d+):(\d+):([\d.]+)/,
		);
		const durationSeconds = durationMatch
			? Number(durationMatch[1]) * 3600 +
				Number(durationMatch[2]) * 60 +
				Number(durationMatch[3])
			: null;
		const videoLine = output.text.match(
			/Video:\s*([^\s,]+)[^\n]*(?:, \d+x\d+)?/i,
		);
		const resolutionMatch = output.text.match(/,\s*(\d{2,5}x\d{2,5})/);
		const audioLine = output.text.match(/Audio:\s*([^\s,]+)/i);
		const bitrateMatch = output.text.match(/,\s*(\d+\s*kb\/s)/i);
		const isAudioOnlyContainer =
			AUDIO_EXTENSIONS.has(extension) && !VIDEO_EXTENSIONS.has(extension);
		const hasCover =
			/attached pic/i.test(output.text) ||
			(isAudioOnlyContainer && videoLine != null);
		const descriptor: MediaDescriptor = {
			path: filePath,
			name: path.basename(filePath),
			extension,
			durationSeconds,
			container: extension || null,
			videoCodec: isAudioOnlyContainer ? null : (videoLine?.[1] ?? null),
			resolution: isAudioOnlyContainer
				? null
				: (resolutionMatch?.[1] ?? null),
			audioCodec: audioLine?.[1] ?? null,
			audioBitrate: bitrateMatch?.[1]?.replace(/\s+/g, ' ') ?? null,
			hasCover,
			fileSizeBytes,
		};
		this.selected = { path: filePath, metadata: descriptor };
		this.pendingDestination = null;
		return descriptor;
	}

	/** Runs FFmpeg's input probe and collects its diagnostic output. */
	private runInspection(
		filePath: string,
	): Promise<{ ok: boolean; text: string; error?: string }> {
		return new Promise((resolve) => {
			const child = spawn(
				this.ffmpegPath,
				['-hide_banner', '-i', filePath],
				{
					stdio: ['ignore', 'pipe', 'pipe'],
				},
			);
			let text = '';
			let errorText = '';
			child.stdout.on('data', (data) => {
				text += data.toString();
			});
			child.stderr.on('data', (data) => {
				text += data.toString();
				errorText += data.toString();
			});
			child.on('error', (error) =>
				resolve({ ok: false, text: '', error: error.message }),
			);
			child.on('close', (code) => {
				const known = /Duration:/.test(text);
				resolve(
					known
						? { ok: true, text }
						: {
								ok: false,
								text,
								error:
									errorText ||
									`FFmpeg exited with code ${code}`,
							},
				);
			});
		});
	}

	/** Opens the native file picker and inspects the selected media. */
	async selectMedia(window: BrowserWindow): Promise<MediaDescriptor | null> {
		const result = await dialog.showOpenDialog(window, {
			title: 'Select a media file',
			properties: ['openFile'],
			filters: [
				{
					name: 'Audio and video files',
					extensions: [...AUDIO_EXTENSIONS, ...VIDEO_EXTENSIONS],
				},
			],
		});
		if (result.canceled || result.filePaths.length === 0) return null;
		return this.inspect(result.filePaths[0]);
	}

	/** Opens the native file picker for a secondary audio file. */
	async selectAudioFile(
		window: BrowserWindow,
	): Promise<SelectedAudioFile | null> {
		const result = await dialog.showOpenDialog(window, {
			title: 'Select an audio file',
			properties: ['openFile'],
			filters: [
				{
					name: 'Audio files',
					extensions: [...AUDIO_EXTENSIONS],
				},
			],
		});
		if (result.canceled || result.filePaths.length === 0) return null;
		const audioPath = result.filePaths[0];
		return { path: audioPath, name: path.basename(audioPath) };
	}

	/** Opens the native file picker for a watermark image file. */
	async selectImageFile(
		window: BrowserWindow,
	): Promise<SelectedAudioFile | null> {
		const result = await dialog.showOpenDialog(window, {
			title: 'Select a watermark image',
			properties: ['openFile'],
			filters: [
				{
					name: 'Image files',
					extensions: [...IMAGE_EXTENSIONS],
				},
			],
		});
		if (result.canceled || result.filePaths.length === 0) return null;
		const imagePath = result.filePaths[0];
		return { path: imagePath, name: path.basename(imagePath) };
	}

	/** Opens the native file picker for a subtitle file. */
	async selectSubtitleFile(
		window: BrowserWindow,
	): Promise<SelectedAudioFile | null> {
		const result = await dialog.showOpenDialog(window, {
			title: 'Select a subtitle file',
			properties: ['openFile'],
			filters: [
				{
					name: 'Subtitle files',
					extensions: [...SUBTITLE_EXTENSIONS],
				},
			],
		});
		if (result.canceled || result.filePaths.length === 0) return null;
		const subtitlePath = result.filePaths[0];
		return { path: subtitlePath, name: path.basename(subtitlePath) };
	}

	/** Selects and associates an output location with a pending job ID. */
	async chooseOutput(
		window: BrowserWindow,
		jobId: string,
		kind: ExtractionKind,
		format: AudioFormat = 'mp3',
		container: VideoContainer = 'mp4',
	): Promise<string | null> {
		if (!this.selected)
			throw new Error(
				'Select media before choosing an output destination.',
			);
		if (!isValidJobId(jobId))
			throw new Error('Invalid output selection ID.');
		if (
			kind !== 'audio-extract' &&
			kind !== 'audio-transcode' &&
			kind !== 'audio-replace' &&
			kind !== 'audio-mute' &&
			kind !== 'cover-jpg' &&
			kind !== 'video-transcode' &&
			kind !== 'media-trim' &&
			kind !== 'video-resize' &&
			kind !== 'video-compress' &&
			kind !== 'video-watermark' &&
			kind !== 'video-subtitles' &&
			kind !== 'frames-jpg'
		)
			throw new Error('Unsupported output type.');
		if (this.activeJob)
			throw new Error('Cannot change output during extraction.');

		let destination: string | null = null;
		const baseName = path.basename(
			this.selected.path,
			path.extname(this.selected.path),
		);
		const inputDirectory = path.dirname(this.selected.path);
		if (kind === 'audio-extract' || kind === 'audio-transcode') {
			const info = AUDIO_FORMAT_INFO[format] ?? AUDIO_FORMAT_INFO.mp3;
			const ext = format in AUDIO_FORMAT_INFO ? format : 'mp3';
			const picked = await dialog.showSaveDialog(window, {
				title: `Choose ${ext.toUpperCase()} destination`,
				defaultPath: path.join(inputDirectory, `${baseName}.${ext}`),
				filters: [{ name: info.label, extensions: [ext] }],
			});
			if (!picked.canceled && picked.filePath) {
				const selectedPath = path.parse(picked.filePath);
				destination = path.join(
					selectedPath.dir,
					`${selectedPath.name}.${ext}`,
				);
			}
		} else if (kind === 'video-transcode') {
			const ext = container in VIDEO_CONTAINER_INFO ? container : 'mp4';
			const info = VIDEO_CONTAINER_INFO[ext];
			const picked = await dialog.showSaveDialog(window, {
				title: `Choose ${ext.toUpperCase()} destination`,
				defaultPath: path.join(inputDirectory, `${baseName}.${ext}`),
				filters: [{ name: info.label, extensions: [ext] }],
			});
			if (!picked.canceled && picked.filePath) {
				const selectedPath = path.parse(picked.filePath);
				destination = path.join(
					selectedPath.dir,
					`${selectedPath.name}.${ext}`,
				);
			}
		} else if (
			kind === 'audio-replace' ||
			kind === 'audio-mute' ||
			kind === 'media-trim' ||
			kind === 'video-resize' ||
			kind === 'video-compress' ||
			kind === 'video-watermark' ||
			kind === 'video-subtitles'
		) {
			const ext =
				path.extname(this.selected.path).slice(1).toLowerCase() ||
				'mp4';
			const suffixMap: Record<string, string> = {
				'audio-mute': 'muted',
				'audio-replace': 'audio',
				'media-trim': 'trimmed',
				'video-resize': 'resized',
				'video-compress': 'compressed',
				'video-watermark': 'watermarked',
				'video-subtitles': 'subtitled',
			};
			const suffix = suffixMap[kind] ?? 'output';
			const picked = await dialog.showSaveDialog(window, {
				title:
					kind === 'audio-mute'
						? 'Choose muted video destination'
						: 'Choose output video destination',
				defaultPath: path.join(
					inputDirectory,
					`${baseName}-${suffix}.${ext}`,
				),
				filters: [
					{
						name: `${ext.toUpperCase()} video`,
						extensions: [ext],
					},
				],
			});
			if (!picked.canceled && picked.filePath) {
				const selectedPath = path.parse(picked.filePath);
				destination = path.join(
					selectedPath.dir,
					`${selectedPath.name}.${ext}`,
				);
			}
		} else if (kind === 'cover-jpg') {
			const picked = await dialog.showSaveDialog(window, {
				title: 'Choose cover image destination',
				defaultPath: path.join(inputDirectory, `${baseName}-cover.jpg`),
				filters: [{ name: 'JPEG image', extensions: ['jpg', 'jpeg'] }],
			});
			if (!picked.canceled && picked.filePath) {
				const selectedPath = path.parse(picked.filePath);
				destination = path.join(
					selectedPath.dir,
					`${selectedPath.name}.jpg`,
				);
			}
		} else {
			const picked = await dialog.showOpenDialog(window, {
				title: 'Choose JPG output folder',
				defaultPath: inputDirectory,
				properties: ['openDirectory', 'createDirectory'],
			});
			if (!picked.canceled && picked.filePaths.length > 0)
				destination = picked.filePaths[0];
		}

		if (destination)
			this.pendingDestination = { jobId, kind, path: destination };
		return destination;
	}

	/** Validates a request and starts its FFmpeg extraction job. */
	async start(
		window: BrowserWindow,
		sender: WebContents,
		request: StartExtractionRequest,
		onProgress: (percent: number | null) => void,
	): Promise<ExtractionResult> {
		if (!this.selected)
			return { status: 'error', message: 'No input media is selected.' };
		if (!isValidJobId(request?.jobId))
			return { status: 'error', message: 'Invalid job ID.' };
		if (
			this.completedJobs.has(request.jobId) ||
			this.activeJob?.id === request.jobId
		)
			return { status: 'error', message: 'Duplicate or expired job ID.' };
		if (this.activeJob)
			return {
				status: 'error',
				message: 'Another extraction is already running.',
			};

		const validation = this.validateRequest(request);
		if (validation) return { status: 'error', message: validation };

		const selection = this.pendingDestination;
		if (
			!selection ||
			selection.jobId !== request.jobId ||
			selection.kind !== request.kind
		)
			return {
				status: 'error',
				message:
					'Choose a matching output destination before extraction.',
			};
		this.pendingDestination = null;
		return this.runJob(window, sender, request, selection.path, onProgress);
	}

	/** Validates request-specific settings and source stream prerequisites. */
	private validateRequest(request: StartExtractionRequest): string | null {
		const meta = this.selected!.metadata;
		switch (request.kind) {
			case 'audio-extract':
				if (meta.audioCodec == null)
					return 'The selected media does not contain an audio stream.';
				return validateAudioExtractSettings(request.settings);
			case 'audio-transcode':
				if (meta.audioCodec == null || meta.videoCodec != null)
					return 'Audio format conversion requires an audio-only file.';
				return validateAudioExtractSettings(request.settings);
			case 'audio-replace':
				if (meta.videoCodec == null)
					return 'Replacing or mixing audio requires a video stream.';
				return validateAudioReplaceSettings(
					request.settings,
					meta.audioCodec != null,
				);
			case 'audio-mute':
				if (meta.videoCodec == null || meta.audioCodec == null)
					return 'Removing audio requires a media file with both video and audio streams.';
				return null;
			case 'cover-jpg':
				if (!meta.hasCover)
					return 'The selected media does not contain cover art.';
				return null;
			case 'video-transcode':
				if (meta.videoCodec == null)
					return 'Transcoding requires a video stream.';
				return validateVideoTranscodeSettings(request.settings);
			case 'media-trim':
				if (meta.videoCodec == null && meta.audioCodec == null)
					return 'Trimming requires a video stream or audio stream.';
				return validateMediaTrimSettings(
					request.settings,
					meta.durationSeconds,
				);
			case 'video-resize':
				if (meta.videoCodec == null)
					return 'Resizing or cropping requires a video stream.';
				return validateVideoResizeSettings(request.settings);
			case 'video-compress':
				if (meta.videoCodec == null)
					return 'Compressing requires a video stream.';
				return validateVideoCompressSettings(
					request.settings,
					meta.durationSeconds,
				);
			case 'video-watermark':
				if (meta.videoCodec == null)
					return 'Adding a watermark requires a video stream.';
				return validateVideoWatermarkSettings(request.settings);
			case 'video-subtitles':
				if (meta.videoCodec == null)
					return 'Adding subtitles requires a video stream.';
				return validateVideoSubtitlesSettings(
					request.settings,
					meta.container,
				);
			case 'frames-jpg':
				return validateFrameSettings(
					request.settings,
					meta.durationSeconds,
				);
		}
	}

	/** Builds FFmpeg CLI arguments for any supported media job kind. */
	private buildJobArgs(
		request: StartExtractionRequest,
		destination: string,
	): string[] {
		switch (request.kind) {
			case 'audio-extract':
				return this.audioExtractArgs(destination, request.settings);
			case 'audio-transcode':
				return this.audioTranscodeArgs(destination, request.settings);
			case 'audio-replace':
				return this.audioReplaceArgs(destination, request.settings);
			case 'audio-mute':
				return [
					'-hide_banner',
					'-y',
					'-i',
					this.selected!.path,
					'-c:v',
					'copy',
					'-an',
					destination,
				];
			case 'cover-jpg':
				return [
					'-hide_banner',
					'-y',
					'-i',
					this.selected!.path,
					'-an',
					'-frames:v',
					'1',
					'-q:v',
					'2',
					destination,
				];
			case 'video-transcode':
				return this.videoTranscodeArgs(destination, request.settings);
			case 'media-trim':
				return this.videoTrimArgs(destination, request.settings);
			case 'video-resize':
				return this.videoResizeArgs(destination, request.settings);
			case 'video-compress':
				return this.videoCompressArgs(destination, request.settings);
			case 'video-watermark':
				return this.videoWatermarkArgs(destination, request.settings);
			case 'video-subtitles':
				return this.videoSubtitlesArgs(destination, request.settings);
			case 'frames-jpg':
				return this.frameArgs(destination, request.settings);
		}
	}

	/** Runs FFmpeg and resolves with the job's final result. */
	private runJob(
		window: BrowserWindow,
		sender: WebContents,
		request: StartExtractionRequest,
		destination: string,
		onProgress: (percent: number | null) => void,
	): Promise<ExtractionResult> {
		return new Promise((resolve) => {
			const args = this.buildJobArgs(request, destination);
			const isFrameJob = request.kind === 'frames-jpg';

			let stderr = '';
			const process = spawn(this.ffmpegPath, args, {
				stdio: ['pipe', 'pipe', 'pipe'],
			});
			const job: Job = {
				id: request.jobId,
				sender,
				process,
				kind: request.kind,
				outputs: isFrameJob ? [] : [destination],
				outputDirectory: isFrameJob ? destination : undefined,
				aborted: false,
				existingFrameFiles:
					isFrameJob && fs.existsSync(destination)
						? new Set(
								fs
									.readdirSync(destination)
									.filter((name) =>
										/^frame-\d{6}\.(jpe?g|png|webp)$/i.test(
											name,
										),
									)
									.map((name) =>
										path.join(destination, name),
									),
							)
						: new Set(),
			};
			this.activeJob = job;

			process.stderr.on('data', (data) => {
				stderr += data.toString();
				const time = stderr
					.slice(-4000)
					.match(/time=(\d+):(\d+):([\d.]+)/);
				if (time) {
					const seconds =
						Number(time[1]) * 3600 +
						Number(time[2]) * 60 +
						Number(time[3]);
					const duration = this.selected?.metadata.durationSeconds;
					onProgress(
						duration
							? Math.min(
									100,
									Math.max(0, (seconds / duration) * 100),
								)
							: null,
					);
				} else {
					onProgress(null);
				}
			});

			process.on('error', (error) => {
				if (this.activeJob === job) this.activeJob = null;
				resolve({ status: 'error', message: error.message });
			});

			process.on('close', (code) => {
				if (this.activeJob === job) this.activeJob = null;
				if (job.aborted) {
					this.removePartialOutputs(job);
					resolve({ status: 'cancelled', jobId: request.jobId });
					return;
				}
				if (code !== 0) {
					resolve({
						status: 'error',
						message:
							stderr.trim() || `FFmpeg exited with code ${code}.`,
					});
					return;
				}

				if (request.kind !== 'frames-jpg') {
					if (
						!fs.existsSync(destination) ||
						fs.statSync(destination).size === 0
					) {
						resolve({
							status: 'error',
							message:
								'FFmpeg completed without producing the output file.',
						});
						return;
					}
					job.outputs = [destination];
					this.completedJobs.set(request.jobId, {
						kind: request.kind,
						outputs: job.outputs,
						sender,
					});
					resolve({
						status: 'success',
						kind: request.kind,
						outputPath: destination,
					});
				} else {
					const files = fs.existsSync(destination)
						? fs
								.readdirSync(destination)
								.filter((name) =>
									/\.(jpe?g|png|webp)$/i.test(name),
								)
								.map((name) => path.join(destination, name))
								.filter(
									(file) => !job.existingFrameFiles.has(file),
								)
								.filter((file) => fs.statSync(file).size > 0)
						: [];
					if (files.length === 0) {
						resolve({
							status: 'error',
							message:
								'FFmpeg completed without producing any JPG frames.',
						});
						return;
					}
					job.outputs = files;
					this.completedJobs.set(request.jobId, {
						kind: 'frames-jpg',
						outputs: files,
						directory: destination,
						sender,
					});
					resolve({
						status: 'success',
						kind: 'frames-jpg',
						outputPath: destination,
						outputFiles: files,
					});
				}
			});
		});
	}

	/** Builds FFmpeg arguments for extracting audio in the requested format. */
	private audioExtractArgs(
		destination: string,
		settings: AudioExtractSettings,
	): string[] {
		const info = AUDIO_FORMAT_INFO[settings.format];
		const args = [
			'-hide_banner',
			'-y',
			'-i',
			this.selected!.path,
			'-vn',
			'-ac',
			'2',
		];
		if (settings.sampleRate != null) {
			args.push('-ar', String(settings.sampleRate));
		}
		if (info.lossy && settings.bitrate) {
			args.push('-b:a', settings.bitrate);
		}
		args.push('-c:a', info.codec, destination);
		return args;
	}

	/** Builds FFmpeg arguments for converting an audio-only file to another format. */
	private audioTranscodeArgs(
		destination: string,
		settings: AudioExtractSettings,
	): string[] {
		const info = AUDIO_FORMAT_INFO[settings.format];
		const args = [
			'-hide_banner',
			'-y',
			'-i',
			this.selected!.path,
			'-map',
			'0:a:0',
			'-vn',
		];
		if (settings.sampleRate != null) {
			args.push('-ar', String(settings.sampleRate));
		}
		if (info.lossy && settings.bitrate) {
			args.push('-b:a', settings.bitrate);
		}
		args.push('-c:a', info.codec, destination);
		return args;
	}

	/** Builds FFmpeg arguments for replacing or mixing a video's audio track. */
	private audioReplaceArgs(
		destination: string,
		settings: AudioReplaceSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		const offset = settings.offsetSeconds ?? 0;

		if (settings.mode === 'replace') {
			if (offset > 0) {
				args.push('-itsoffset', String(offset));
			}
			args.push(
				'-i',
				settings.audioPath,
				'-map',
				'0:v:0',
				'-map',
				'1:a:0',
				'-c:v',
				'copy',
				'-shortest',
				destination,
			);
			return args;
		}

		const delayMs = Math.round(offset * 1000);
		const filter =
			delayMs > 0
				? `[1:a:0]adelay=${delayMs}|${delayMs}[delayed];[0:a:0][delayed]amix=inputs=2:duration=first:dropout_transition=2[aout]`
				: '[0:a:0][1:a:0]amix=inputs=2:duration=first:dropout_transition=2[aout]';
		args.push(
			'-i',
			settings.audioPath,
			'-filter_complex',
			filter,
			'-map',
			'0:v:0',
			'-map',
			'[aout]',
			'-c:v',
			'copy',
			destination,
		);
		return args;
	}

	/** Builds FFmpeg arguments for transcoding a video to another container or codec. */
	private videoTranscodeArgs(
		destination: string,
		settings: VideoTranscodeSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		const info = VIDEO_CONTAINER_INFO[settings.container];

		if (settings.container === 'gif') {
			const filters = ['fps=12'];
			if (settings.resolution) {
				filters.push(
					`scale=${settings.resolution.replace('x', ':')}:flags=lanczos`,
				);
			}
			args.push('-vf', filters.join(','), '-an', destination);
			return args;
		}

		const codec =
			settings.videoCodec && info.allowedCodecs.has(settings.videoCodec)
				? settings.videoCodec
				: info.defaultCodec!;
		args.push('-c:v', codec);

		if (settings.resolution) {
			args.push('-vf', `scale=${settings.resolution.replace('x', ':')}`);
		}
		if (settings.videoBitrate) {
			args.push('-b:v', settings.videoBitrate);
		} else {
			const crf = settings.crf ?? 23;
			args.push('-crf', String(crf));
			if (codec === 'libvpx-vp9') {
				args.push('-b:v', '0');
			}
		}
		if (info.audioCodec) {
			args.push('-c:a', info.audioCodec);
		}
		args.push(destination);
		return args;
	}

	/** Builds FFmpeg arguments for trimming a video time range. */
	private videoTrimArgs(
		destination: string,
		settings: VideoTrimSettings,
	): string[] {
		const start = settings.startSeconds ?? 0;
		const args = ['-hide_banner', '-y'];
		if (start > 0) {
			args.push('-ss', String(start));
		}
		args.push('-i', this.selected!.path);
		if (settings.endSeconds != null) {
			args.push('-t', String(settings.endSeconds - start));
		}
		if (settings.losslessCopy !== false) {
			args.push('-c', 'copy');
		}
		args.push(destination);
		return args;
	}

	/** Builds FFmpeg arguments for resizing or cropping a video. */
	private videoResizeArgs(
		destination: string,
		settings: VideoResizeSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		let filter: string;
		if (settings.mode === 'resize') {
			const w = settings.width ?? -2;
			const h = settings.height ?? -2;
			filter = `scale=${w}:${h}`;
		} else if (settings.aspectRatio && settings.aspectRatio !== 'custom') {
			const [rw, rh] = CROP_ASPECT_RATIOS[settings.aspectRatio];
			filter = `crop='min(iw,ih*${rw}/${rh})':'min(ih,iw*${rh}/${rw})'`;
		} else {
			const cw = settings.cropWidth!;
			const ch = settings.cropHeight!;
			const cx = settings.cropX ?? 0;
			const cy = settings.cropY ?? 0;
			filter = `crop=${cw}:${ch}:${cx}:${cy}`;
		}
		args.push('-vf', filter, '-c:a', 'copy', destination);
		return args;
	}

	/** Builds FFmpeg arguments for compressing a video by preset or target file size. */
	private videoCompressArgs(
		destination: string,
		settings: VideoCompressSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		const ext = path.extname(destination).slice(1).toLowerCase();
		const isWebm = ext === 'webm';
		args.push('-c:v', isWebm ? 'libvpx-vp9' : 'libx264');

		if (settings.mode === 'preset') {
			const crfMap = { high: 20, balanced: 24, compact: 28 } as const;
			const crf = crfMap[settings.preset ?? 'balanced'];
			args.push('-crf', String(crf));
			if (isWebm) {
				args.push('-b:v', '0');
			} else {
				args.push('-preset', 'medium');
			}
			args.push('-c:a', isWebm ? 'libopus' : 'aac', '-b:a', '128k');
		} else {
			const duration = this.selected!.metadata.durationSeconds!;
			const audioKbps = 128;
			const totalKbps = (settings.targetSizeMb! * 8192) / duration;
			const videoKbps = Math.max(100, Math.floor(totalKbps - audioKbps));
			args.push(
				'-b:v',
				`${videoKbps}k`,
				'-maxrate',
				`${Math.round(videoKbps * 1.5)}k`,
				'-bufsize',
				`${videoKbps * 2}k`,
				'-c:a',
				isWebm ? 'libopus' : 'aac',
				'-b:a',
				`${audioKbps}k`,
			);
		}
		args.push(destination);
		return args;
	}

	/** Builds FFmpeg arguments for adding an image or text watermark to a video. */
	private videoWatermarkArgs(
		destination: string,
		settings: VideoWatermarkSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		const opacity = settings.opacity ?? 0.8;
		const pos = settings.position ?? 'bottom-right';
		const overlayPos: Record<WatermarkPosition, string> = {
			'top-left': '16:16',
			'top-right': 'W-w-16:16',
			'bottom-left': '16:H-h-16',
			'bottom-right': 'W-w-16:H-h-16',
			center: '(W-w)/2:(H-h)/2',
		};
		const textPos: Record<WatermarkPosition, string> = {
			'top-left': 'x=16:y=16',
			'top-right': 'x=w-tw-16:y=16',
			'bottom-left': 'x=16:y=h-th-16',
			'bottom-right': 'x=w-tw-16:y=h-th-16',
			center: 'x=(w-tw)/2:y=(h-th)/2',
		};

		if (settings.mode === 'image') {
			const scale = (settings.scalePercent ?? 100) / 100;
			args.push(
				'-i',
				settings.imagePath!,
				'-filter_complex',
				`[1:v]scale=iw*${scale}:-1,format=rgba,colorchannelmixer=aa=${opacity}[wm];[0:v][wm]overlay=${overlayPos[pos]}[vout]`,
				'-map',
				'[vout]',
				'-map',
				'0:a?',
				'-c:a',
				'copy',
				destination,
			);
			return args;
		}

		const escapedText = (settings.text ?? '')
			.replace(/\\/g, '\\\\')
			.replace(/:/g, '\\:')
			.replace(/'/g, "\\'");
		const fontSize = settings.fontSize ?? 32;
		args.push(
			'-vf',
			`drawtext=text='${escapedText}':fontsize=${fontSize}:fontcolor=white@${opacity}:${textPos[pos]}`,
			'-c:a',
			'copy',
			destination,
		);
		return args;
	}

	/** Builds FFmpeg arguments for burning or soft-embedding subtitles into a video. */
	private videoSubtitlesArgs(
		destination: string,
		settings: VideoSubtitlesSettings,
	): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		if (settings.mode === 'burn') {
			const escapedPath = settings.subtitlePath
				.replace(/\\/g, '\\\\')
				.replace(/:/g, '\\:')
				.replace(/'/g, "\\'");
			args.push(
				'-vf',
				`subtitles='${escapedPath}'`,
				'-c:a',
				'copy',
				destination,
			);
			return args;
		}
		const ext = path.extname(destination).slice(1).toLowerCase();
		const subCodec = ext === 'mp4' || ext === 'mov' ? 'mov_text' : 'srt';
		args.push(
			'-i',
			settings.subtitlePath,
			'-c',
			'copy',
			'-c:s',
			subCodec,
			destination,
		);
		return args;
	}

	/** Builds FFmpeg arguments for the requested frame range and sampling mode. */
	private frameArgs(destination: string, settings: FrameSettings): string[] {
		const args = ['-hide_banner', '-y', '-i', this.selected!.path];
		if (settings.startSeconds != null)
			args.push('-ss', String(settings.startSeconds));
		if (settings.durationSeconds != null)
			args.push('-t', String(settings.durationSeconds));
		const filters: string[] = [];
		if (settings.size)
			filters.push(`scale=${settings.size.replace('x', ':')}`);
		switch (settings.samplingMode) {
			case 'frameInterval':
				filters.push(`select=not(mod(n\\,${settings.samplingValue}))`);
				break;
			case 'timeInterval':
				filters.push(`fps=1/${settings.samplingValue}`);
				break;
			case 'percentage':
				filters.push(
					`fps=1/${((this.selected!.metadata.durationSeconds! * Number(settings.samplingValue!)) / 100).toFixed(6)}`,
				);
				break;
			case 'frameRate':
				filters.push(`fps=${settings.samplingValue}`);
				break;
			case 'frameCount':
				break;
		}
		if (
			settings.samplingMode === 'frameInterval' ||
			settings.samplingMode === 'timeInterval' ||
			settings.samplingMode === 'percentage'
		) {
			args.push('-vsync', '0');
		}
		if (filters.length) args.push('-vf', filters.join(','));
		if (settings.samplingMode === 'frameCount') {
			args.push('-frames:v', String(settings.samplingValue));
		}
		const format = settings.format ?? 'jpg';
		if (format === 'jpg') {
			args.push('-q:v', '2');
		} else if (format === 'webp') {
			args.push('-quality', '85');
		}
		args.push(path.join(destination, `frame-%06d.${format}`));
		return args;
	}

	/** Aborts the active extraction if it belongs to the requesting renderer. */
	abort(sender: WebContents, jobId: string): void {
		if (!isValidJobId(jobId)) throw new Error('Invalid extraction job ID.');
		if (!this.activeJob || this.activeJob.id !== jobId)
			throw new Error('Unknown or inactive extraction job.');
		if (this.activeJob.sender !== sender)
			throw new Error('Unknown or foreign extraction job.');
		this.activeJob.aborted = true;
		this.activeJob.process.kill('SIGKILL');
	}

	/** Reveals a completed output after verifying that the job belongs to sender. */
	reveal(sender: WebContents, jobId: string): void {
		if (!isValidJobId(jobId)) throw new Error('Invalid extraction job ID.');
		const completed = this.completedJobs.get(jobId);
		if (!completed || completed.sender !== sender)
			throw new Error('Unknown or foreign extraction job.');
		const output =
			completed.kind === 'frames-jpg'
				? completed.directory || completed.outputs[0]
				: completed.outputs[0];
		if (!output || !fs.existsSync(output))
			throw new Error('The completed output no longer exists.');
		if (completed.kind === 'frames-jpg') shell.openPath(output);
		else shell.showItemInFolder(output);
	}

	/** Removes newly generated output files after an extraction is cancelled. */
	private removePartialOutputs(job: Job) {
		for (const file of job.outputs) {
			try {
				if (fs.existsSync(file)) fs.unlinkSync(file);
			} catch {
				/* ignore cleanup errors */
			}
		}
		if (job.outputDirectory && fs.existsSync(job.outputDirectory)) {
			for (const name of fs.readdirSync(job.outputDirectory)) {
				if (!/^frame-\d{6}\.(jpe?g|png|webp)$/i.test(name)) continue;
				const file = path.join(job.outputDirectory, name);
				if (job.existingFrameFiles.has(file)) continue;
				try {
					fs.unlinkSync(file);
				} catch {
					/* ignore cleanup errors */
				}
			}
		}
	}
}
