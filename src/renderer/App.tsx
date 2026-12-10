import {
	useEffect,
	useRef,
	useState,
	type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Mousewheel } from 'swiper/modules';
import type { Swiper as SwiperInstance } from 'swiper';
import 'swiper/css';
import type {
	AudioExtractSettings,
	AudioReplaceSettings,
	AudioTranscodeSettings,
	FrameSettings,
	MediaDescriptor,
	StartExtractionRequest,
	VideoCompressSettings,
	VideoResizeSettings,
	VideoSubtitlesSettings,
	VideoTranscodeSettings,
	VideoTrimSettings,
	VideoWatermarkSettings,
} from '../shared/media-contract';
import { AppOverlay } from './components/common/AppOverlay';
import { ConfirmAbortDialog } from './components/common/ConfirmAbortDialog';
import { ActionStageView } from './components/views/ActionStageView';
import { ConfigureStageView } from './components/views/ConfigureStageView';
import { MediaStageView } from './components/views/MediaStageView';
import type { Action, JobState } from './types/workflow';
import {
	STAGE_NAMES,
	audioReplaceSettingsError,
	createJobId,
	frameSettingsError,
	isEditableTarget,
	isNonNavigationTarget,
	videoCompressSettingsError,
	videoResizeSettingsError,
	videoSubtitlesSettingsError,
	videoTranscodeSettingsError,
	videoTrimSettingsError,
	videoWatermarkSettingsError,
} from './utils/media-workflow';
import './App.css';

const DEFAULT_AUDIO_EXTRACT_SETTINGS: AudioExtractSettings = {
	format: 'mp3',
	bitrate: '192k',
	sampleRate: 44100,
};

const DEFAULT_AUDIO_TRANSCODE_SETTINGS: AudioTranscodeSettings = {
	format: 'mp3',
	bitrate: '192k',
	sampleRate: 44100,
};

const DEFAULT_AUDIO_REPLACE_SETTINGS: AudioReplaceSettings = {
	audioPath: '',
	mode: 'replace',
};

const DEFAULT_VIDEO_TRANSCODE_SETTINGS: VideoTranscodeSettings = {
	container: 'mp4',
	videoCodec: 'libx264',
	crf: 23,
};

const DEFAULT_VIDEO_TRIM_SETTINGS: VideoTrimSettings = {
	startSeconds: 0,
	losslessCopy: true,
};

const DEFAULT_VIDEO_RESIZE_SETTINGS: VideoResizeSettings = {
	mode: 'resize',
	width: 1280,
	aspectRatio: '16:9',
};

const DEFAULT_VIDEO_COMPRESS_SETTINGS: VideoCompressSettings = {
	mode: 'preset',
	preset: 'balanced',
};

const DEFAULT_VIDEO_WATERMARK_SETTINGS: VideoWatermarkSettings = {
	mode: 'text',
	text: '',
	position: 'bottom-right',
	opacity: 0.8,
	scalePercent: 100,
	fontSize: 32,
};

const DEFAULT_VIDEO_SUBTITLES_SETTINGS: VideoSubtitlesSettings = {
	subtitlePath: '',
	mode: 'burn',
};

const DEFAULT_FRAME_SETTINGS: FrameSettings = {
	format: 'jpg',
	samplingMode: 'frameCount',
	samplingValue: 10,
};

/**
 * Coordinates the three-stage media conversion workflow across view components
 * and delegates filesystem, media inspection, and FFmpeg work to the main-process API.
 */
export default function App() {
	const verticalRef = useRef<SwiperInstance | null>(null);
	const mediaRef = useRef<SwiperInstance | null>(null);
	const actionRef = useRef<SwiperInstance | null>(null);
	const stageHeadingRefs = useRef<Array<HTMLHeadingElement | null>>([]);
	const jobStateHeadingRef = useRef<HTMLHeadingElement | null>(null);
	const previousStageRef = useRef(0);
	const progressAnnouncementRef = useRef({ percent: 0, time: 0 });

	const [stage, setStage] = useState(0);
	const [mediaSlide, setMediaSlide] = useState(0);
	const [actionSlide, setActionSlide] = useState(0);
	const [media, setMedia] = useState<MediaDescriptor | null>(null);
	const [analyzing, setAnalyzing] = useState(false);
	const [error, setError] = useState('');
	const [announcement, setAnnouncement] = useState('');
	const [action, setAction] = useState<Action | null>(null);
	const [destination, setDestination] = useState('');
	const [jobState, setJobState] = useState<JobState>('idle');
	const [jobId, setJobId] = useState('');
	const [choosingOutput, setChoosingOutput] = useState(false);
	const [progress, setProgress] = useState<number | null>(null);
	const [outputFiles, setOutputFiles] = useState<string[]>([]);
	const [confirmOpen, setConfirmOpen] = useState(false);
	const [audioExtractSettings, setAudioExtractSettings] =
		useState<AudioExtractSettings>(DEFAULT_AUDIO_EXTRACT_SETTINGS);
	const [audioTranscodeSettings, setAudioTranscodeSettings] =
		useState<AudioTranscodeSettings>(DEFAULT_AUDIO_TRANSCODE_SETTINGS);
	const [audioReplaceSettings, setAudioReplaceSettings] =
		useState<AudioReplaceSettings>(DEFAULT_AUDIO_REPLACE_SETTINGS);
	const [secondaryAudioName, setSecondaryAudioName] = useState('');
	const [videoTranscodeSettings, setVideoTranscodeSettings] =
		useState<VideoTranscodeSettings>(DEFAULT_VIDEO_TRANSCODE_SETTINGS);
	const [videoTrimSettings, setVideoTrimSettings] =
		useState<VideoTrimSettings>(DEFAULT_VIDEO_TRIM_SETTINGS);
	const [videoResizeSettings, setVideoResizeSettings] =
		useState<VideoResizeSettings>(DEFAULT_VIDEO_RESIZE_SETTINGS);
	const [videoCompressSettings, setVideoCompressSettings] =
		useState<VideoCompressSettings>(DEFAULT_VIDEO_COMPRESS_SETTINGS);
	const [videoWatermarkSettings, setVideoWatermarkSettings] =
		useState<VideoWatermarkSettings>(DEFAULT_VIDEO_WATERMARK_SETTINGS);
	const [watermarkImageName, setWatermarkImageName] = useState('');
	const [videoSubtitlesSettings, setVideoSubtitlesSettings] =
		useState<VideoSubtitlesSettings>(DEFAULT_VIDEO_SUBTITLES_SETTINGS);
	const [subtitleFileName, setSubtitleFileName] = useState('');
	const [frameSettings, setFrameSettings] = useState<FrameSettings>(
		DEFAULT_FRAME_SETTINGS,
	);

	const duration = media?.durationSeconds ?? null;
	const settingsErrors = frameSettingsError(frameSettings, duration);
	const audioReplaceErrors = audioReplaceSettingsError(
		audioReplaceSettings,
		media?.audioCodec != null,
	);
	const videoTranscodeErrors = videoTranscodeSettingsError(
		videoTranscodeSettings,
	);
	const videoTrimErrors = videoTrimSettingsError(videoTrimSettings, duration);
	const videoResizeErrors = videoResizeSettingsError(videoResizeSettings);
	const videoCompressErrors = videoCompressSettingsError(
		videoCompressSettings,
		duration,
	);
	const videoWatermarkErrors = videoWatermarkSettingsError(
		videoWatermarkSettings,
	);
	const videoSubtitlesErrors = videoSubtitlesSettingsError(
		videoSubtitlesSettings,
		media?.container ?? null,
	);
	const hasErrors = (errors: Record<string, string | undefined>) =>
		Object.values(errors).some(Boolean);
	const hasSettingsError =
		(action === 'frames' && hasErrors(settingsErrors)) ||
		(action === 'audio-replace' && hasErrors(audioReplaceErrors)) ||
		(action === 'video-transcode' && hasErrors(videoTranscodeErrors)) ||
		(action === 'media-trim' && hasErrors(videoTrimErrors)) ||
		(action === 'video-resize' && hasErrors(videoResizeErrors)) ||
		(action === 'video-compress' && hasErrors(videoCompressErrors)) ||
		(action === 'video-watermark' && hasErrors(videoWatermarkErrors)) ||
		(action === 'video-subtitles' && hasErrors(videoSubtitlesErrors));
	const jobBusy = jobState === 'running' || jobState === 'cancelling';
	const canSwipeForward =
		!jobBusy &&
		((stage === 0 && Boolean(media)) ||
			(stage >= 1 && Boolean(media && action)));

	// Mirror latest gating state for synchronous Swiper slide-change callbacks.
	const workflowRef = useRef({ stage, media, action, jobBusy });

	useEffect(() => {
		workflowRef.current = { stage, media, action, jobBusy };
	}, [stage, media, action, jobBusy]);

	useEffect(() => {
		if (previousStageRef.current === stage) return;
		previousStageRef.current = stage;
		window.setTimeout(
			() =>
				stageHeadingRefs.current[stage]?.focus({
					preventScroll: true,
				}),
			0,
		);
	}, [stage]);

	useEffect(() => {
		if (verticalRef.current?.activeIndex === stage) return;
		verticalRef.current?.slideTo(stage);
	}, [stage]);

	useEffect(() => {
		if (mediaRef.current?.activeIndex === mediaSlide) return;
		mediaRef.current?.slideTo(mediaSlide);
	}, [mediaSlide, media]);

	useEffect(() => {
		const handleGlobalKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || confirmOpen) return;
			if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
			if (isEditableTarget(event.target)) return;

			if (stage === 0) {
				if (!media) return;
				event.preventDefault();
				if (event.key === 'ArrowLeft') mediaRef.current?.slidePrev();
				else mediaRef.current?.slideNext();
			} else if (stage === 1) {
				event.preventDefault();
				if (event.key === 'ArrowLeft') actionRef.current?.slidePrev();
				else actionRef.current?.slideNext();
			}
		};
		window.addEventListener('keydown', handleGlobalKeyDown);
		return () => window.removeEventListener('keydown', handleGlobalKeyDown);
	}, [stage, media, confirmOpen]);

	useEffect(() => {
		if (
			jobState !== 'running' &&
			jobState !== 'cancelling' &&
			jobState !== 'cancelled'
		)
			return;
		window.setTimeout(
			() => jobStateHeadingRef.current?.focus({ preventScroll: true }),
			0,
		);
	}, [jobState]);

	useEffect(() => {
		const unsubscribe = window.mediaApi?.onProgress((event) => {
			if (event.jobId !== jobId) return;
			setProgress(event.percent);
			if (event.percent != null) {
				const now = Date.now();
				const percent = Math.round(event.percent);
				const previous = progressAnnouncementRef.current;
				// Throttle polite live announcements to every 10% or 15 seconds.
				if (
					percent === 100 ||
					percent - previous.percent >= 10 ||
					now - previous.time >= 15000
				) {
					setAnnouncement(`Extraction ${percent}% complete.`);
					progressAnnouncementRef.current = { percent, time: now };
				}
			}
		});
		return () => unsubscribe?.();
	}, [jobId]);

	/** Checks whether the workflow can navigate to the requested vertical stage. */
	const canMoveStage = (next: number) => {
		const current = workflowRef.current;
		if (next < 0 || next > 2 || current.jobBusy) return false;
		if (next > current.stage + 1) return false;
		if (next > current.stage && current.stage === 0 && !current.media)
			return false;
		if (next > current.stage && current.stage === 1 && !current.action)
			return false;
		if (next > 0 && !current.media) return false;
		if (next > 1 && !current.action) return false;
		return true;
	};

	/** Navigates to a stage only when its prerequisite selections are complete. */
	const moveStage = (next: number) => {
		if (!canMoveStage(next)) return;
		setStage(next);
		verticalRef.current?.slideTo(next);
	};

	/** Keeps touch/wheel swipe navigation synchronized with gated workflow state. */
	const handleStageSlideChange = (swiper: SwiperInstance) => {
		const next = swiper.activeIndex;
		if (!canMoveStage(next)) {
			swiper.slideTo(workflowRef.current.stage, 0);
			return;
		}
		if (next !== workflowRef.current.stage) setStage(next);
	};

	/** Maps vertical arrow keys to stage navigation outside interactive controls. */
	const handleStageKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
		if (isNonNavigationTarget(event.target)) return;
		if (
			event.target instanceof HTMLElement &&
			event.target.closest('.carousel')
		)
			return;
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			moveStage(stage + (event.key === 'ArrowDown' ? 1 : -1));
		}
	};

	/** Resets extraction job state while keeping the selected media and action. */
	const resetJob = () => {
		setJobState('idle');
		setJobId('');
		setProgress(null);
		setOutputFiles([]);
		setDestination('');
		setChoosingOutput(false);
	};

	/** Returns to the media picker after a completed or cancelled extraction. */
	const returnToMediaSelection = () => {
		resetJob();
		setAction(null);
		setMediaSlide(1);
		setStage(0);
	};

	/** Applies inspected media metadata and advances the first carousel to review. */
	const applyInspectedMedia = (result: MediaDescriptor) => {
		setMedia(result);
		setAction(null);
		resetJob();
		setMediaSlide(1);
		setAnnouncement(`Media analysis complete. ${result.name} is ready.`);
		window.setTimeout(
			() =>
				document
					.querySelector<HTMLElement>('#media-review-heading')
					?.focus({ preventScroll: true }),
			0,
		);
	};

	/** Clears stale media state and announces inspection failures. */
	const handleInspectionError = (cause: unknown) => {
		setMedia(null);
		setAction(null);
		resetJob();
		const message =
			cause instanceof Error
				? cause.message
				: 'The file could not be analyzed.';
		setError(message);
		setAnnouncement(`Media analysis failed. ${message}`);
	};

	/** Clears the selected media via IPC and resets dependent workflow state. */
	const clearMedia = async () => {
		if (jobBusy) return;
		setError('');
		try {
			await window.mediaApi?.clearSelection();
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: 'Could not clear the media.';
			setError(message);
			setAnnouncement(`Could not remove the media. ${message}`);
			return;
		}
		setMedia(null);
		setAction(null);
		setAudioExtractSettings(DEFAULT_AUDIO_EXTRACT_SETTINGS);
		setAudioTranscodeSettings(DEFAULT_AUDIO_TRANSCODE_SETTINGS);
		setAudioReplaceSettings(DEFAULT_AUDIO_REPLACE_SETTINGS);
		setSecondaryAudioName('');
		setVideoTranscodeSettings(DEFAULT_VIDEO_TRANSCODE_SETTINGS);
		setVideoTrimSettings(DEFAULT_VIDEO_TRIM_SETTINGS);
		setVideoResizeSettings(DEFAULT_VIDEO_RESIZE_SETTINGS);
		setVideoCompressSettings(DEFAULT_VIDEO_COMPRESS_SETTINGS);
		setVideoWatermarkSettings(DEFAULT_VIDEO_WATERMARK_SETTINGS);
		setWatermarkImageName('');
		setVideoSubtitlesSettings(DEFAULT_VIDEO_SUBTITLES_SETTINGS);
		setSubtitleFileName('');
		setFrameSettings(DEFAULT_FRAME_SETTINGS);
		resetJob();
		setError('');
		setAnnouncement('Media selection cleared.');
		setMediaSlide(0);
	};

	/** Inspects a file dropped into the renderer and presents its metadata. */
	const inspectDroppedFile = async (file: File) => {
		setAnalyzing(true);
		setError('');
		try {
			const result = await window.mediaApi.inspectDroppedMedia(file);
			applyInspectedMedia(result);
		} catch (cause) {
			handleInspectionError(cause);
		} finally {
			setAnalyzing(false);
		}
	};

	/** Opens the native media picker and presents metadata for the chosen file. */
	const selectMedia = async () => {
		setAnalyzing(true);
		setError('');
		try {
			const result = await window.mediaApi.selectMedia();
			if (result) applyInspectedMedia(result);
		} catch (cause) {
			handleInspectionError(cause);
		} finally {
			setAnalyzing(false);
		}
	};

	/** Selects an extraction type, clears previous job state, and opens configuration. */
	const chooseAction = (next: Action) => {
		setAction(next);
		setError('');
		resetJob();
		if (!jobBusy && media) setStage(2);
	};

	/** Updates audio extraction settings and clears any stale output path when format changes. */
	const handleAudioExtractSettingsChange = (next: AudioExtractSettings) => {
		if (next.format !== audioExtractSettings.format && destination) {
			setDestination('');
			setJobId('');
		}
		setAudioExtractSettings(next);
	};

	/** Updates audio conversion settings and clears a stale output path on format changes. */
	const handleAudioTranscodeSettingsChange = (
		next: AudioTranscodeSettings,
	) => {
		if (next.format !== audioTranscodeSettings.format && destination) {
			setDestination('');
			setJobId('');
		}
		setAudioTranscodeSettings(next);
	};

	/** Updates video transcode settings and clears any stale output path when container changes. */
	const handleVideoTranscodeSettingsChange = (
		next: VideoTranscodeSettings,
	) => {
		if (
			next.container !== videoTranscodeSettings.container &&
			destination
		) {
			setDestination('');
			setJobId('');
		}
		setVideoTranscodeSettings(next);
	};

	/** Opens the native picker for a secondary audio file to replace or mix. */
	const selectAudioFile = async () => {
		setError('');
		try {
			const picked = await window.mediaApi.selectAudioFile();
			if (picked) {
				setAudioReplaceSettings((prev) => ({
					...prev,
					audioPath: picked.path,
				}));
				setSecondaryAudioName(picked.name);
				setAnnouncement(`Audio file selected: ${picked.name}`);
			}
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: 'Could not select audio file.';
			setError(message);
			setAnnouncement(`Audio selection failed. ${message}`);
		}
	};

	/** Opens the native picker for a watermark image file. */
	const selectImageFile = async () => {
		setError('');
		try {
			const picked = await window.mediaApi.selectImageFile();
			if (picked) {
				setVideoWatermarkSettings((prev) => ({
					...prev,
					imagePath: picked.path,
				}));
				setWatermarkImageName(picked.name);
				setAnnouncement(`Watermark image selected: ${picked.name}`);
			}
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: 'Could not select watermark image.';
			setError(message);
			setAnnouncement(`Image selection failed. ${message}`);
		}
	};

	/** Opens the native picker for a subtitle file. */
	const selectSubtitleFile = async () => {
		setError('');
		try {
			const picked = await window.mediaApi.selectSubtitleFile();
			if (picked) {
				setVideoSubtitlesSettings((prev) => ({
					...prev,
					subtitlePath: picked.path,
				}));
				setSubtitleFileName(picked.name);
				setAnnouncement(`Subtitle file selected: ${picked.name}`);
			}
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: 'Could not select subtitle file.';
			setError(message);
			setAnnouncement(`Subtitle selection failed. ${message}`);
		}
	};

	/** Maps the active UI action to its main-process extraction kind. */
	const actionToKind = (
		currentAction: Action,
	): StartExtractionRequest['kind'] => {
		switch (currentAction) {
			case 'audio':
				return 'audio-extract';
			case 'audio-transcode':
				return 'audio-transcode';
			case 'audio-replace':
				return 'audio-replace';
			case 'audio-mute':
				return 'audio-mute';
			case 'cover':
				return 'cover-jpg';
			case 'video-transcode':
				return 'video-transcode';
			case 'media-trim':
				return 'media-trim';
			case 'video-resize':
				return 'video-resize';
			case 'video-compress':
				return 'video-compress';
			case 'video-watermark':
				return 'video-watermark';
			case 'video-subtitles':
				return 'video-subtitles';
			case 'frames':
				return 'frames-jpg';
		}
	};

	/** Requests a file or folder destination for a new extraction job. */
	const chooseOutput = async () => {
		if (!media || !action || choosingOutput || hasSettingsError) return;
		setError('');
		setChoosingOutput(true);
		const candidateId = createJobId();
		try {
			const selectedPath = await window.mediaApi.chooseOutput({
				jobId: candidateId,
				kind: actionToKind(action),
				format:
					action === 'audio'
						? audioExtractSettings.format
						: action === 'audio-transcode'
							? audioTranscodeSettings.format
							: undefined,
				container:
					action === 'video-transcode'
						? videoTranscodeSettings.container
						: undefined,
			});
			if (selectedPath) {
				setJobId(candidateId);
				setDestination(selectedPath);
				setOutputFiles([]);
				setProgress(null);
				setAnnouncement(`Output destination selected: ${selectedPath}`);
			}
		} catch (cause) {
			const message =
				cause instanceof Error
					? cause.message
					: 'Could not choose output.';
			setError(message);
			setAnnouncement(`Output selection failed. ${message}`);
		} finally {
			setChoosingOutput(false);
		}
	};

	/** Builds the typed IPC start request for the active workflow action. */
	const buildStartRequest = (
		currentAction: Action,
		currentJobId: string,
	): StartExtractionRequest => {
		switch (currentAction) {
			case 'audio':
				return {
					jobId: currentJobId,
					kind: 'audio-extract',
					settings: audioExtractSettings,
				};
			case 'audio-transcode':
				return {
					jobId: currentJobId,
					kind: 'audio-transcode',
					settings: audioTranscodeSettings,
				};
			case 'audio-replace':
				return {
					jobId: currentJobId,
					kind: 'audio-replace',
					settings: audioReplaceSettings,
				};
			case 'audio-mute':
				return { jobId: currentJobId, kind: 'audio-mute' };
			case 'cover':
				return { jobId: currentJobId, kind: 'cover-jpg' };
			case 'video-transcode':
				return {
					jobId: currentJobId,
					kind: 'video-transcode',
					settings: videoTranscodeSettings,
				};
			case 'media-trim':
				return {
					jobId: currentJobId,
					kind: 'media-trim',
					settings: videoTrimSettings,
				};
			case 'video-resize':
				return {
					jobId: currentJobId,
					kind: 'video-resize',
					settings: videoResizeSettings,
				};
			case 'video-compress':
				return {
					jobId: currentJobId,
					kind: 'video-compress',
					settings: videoCompressSettings,
				};
			case 'video-watermark':
				return {
					jobId: currentJobId,
					kind: 'video-watermark',
					settings: videoWatermarkSettings,
				};
			case 'video-subtitles':
				return {
					jobId: currentJobId,
					kind: 'video-subtitles',
					settings: videoSubtitlesSettings,
				};
			case 'frames':
				return {
					jobId: currentJobId,
					kind: 'frames-jpg',
					settings: frameSettings,
				};
		}
	};

	/** Starts the configured extraction and handles its terminal result. */
	const startExtraction = async () => {
		if (
			!media ||
			!action ||
			!jobId ||
			!destination ||
			choosingOutput ||
			hasSettingsError
		)
			return;
		setError('');
		setJobState('running');
		setProgress(0);
		progressAnnouncementRef.current = { percent: 0, time: Date.now() };
		setAnnouncement('Extraction started.');
		try {
			const result = await window.mediaApi.startExtraction(
				buildStartRequest(action, jobId),
			);
			if (result.status === 'cancelled') {
				setJobState('cancelled');
				setJobId('');
				setDestination('');
				setProgress(null);
				setOutputFiles([]);
				setAnnouncement('Extraction cancelled.');
			} else if (result.status === 'error') {
				setJobState('error');
				setError(result.message);
				setAnnouncement(`Extraction failed. ${result.message}`);
			} else if (result.status === 'success') {
				setJobState('success');
				setProgress(100);
				setDestination(result.outputPath);
				setOutputFiles(
					result.kind === 'frames-jpg' ? result.outputFiles : [],
				);
				setAnnouncement('Extraction complete.');
			}
		} catch (cause) {
			setJobState('error');
			const message =
				cause instanceof Error
					? cause.message
					: 'The extraction failed.';
			setError(message);
			setAnnouncement(`Extraction failed. ${message}`);
		}
	};

	/** Confirms cancellation and waits for the main process to stop the job. */
	const stopExtraction = async () => {
		setConfirmOpen(false);
		setJobState('cancelling');
		setAnnouncement(
			'Cancellation requested. Waiting for extraction to stop.',
		);
		try {
			await window.mediaApi.abortExtraction(jobId);
		} catch (cause) {
			setJobState('error');
			setError(
				cause instanceof Error
					? cause.message
					: 'Could not abort extraction.',
			);
		}
	};

	/** Opens the completed extraction output in the system file manager. */
	const revealOutput = async () => {
		if (!jobId) return;
		try {
			await window.mediaApi.revealOutput(jobId);
		} catch (cause) {
			setError(
				cause instanceof Error
					? cause.message
					: 'Could not open the output.',
			);
		}
	};

	return (
		<main className="ganzo-app">
			<AppOverlay stage={stage} stageNames={STAGE_NAMES} />

			<p className="sr-only" role="status" aria-live="polite">
				{announcement}
			</p>

			<Swiper
				className="primary-swiper"
				direction="vertical"
				slidesPerView={1}
				mousewheel={{
					enabled: !jobBusy,
					forceToAxis: true,
					releaseOnEdges: true,
				}}
				modules={[Mousewheel]}
				allowTouchMove={!jobBusy}
				allowSlidePrev={!jobBusy}
				allowSlideNext={canSwipeForward}
				tabIndex={0}
				aria-label="Workflow stages"
				onKeyDownCapture={handleStageKeyDown}
				onSwiper={(swiper) => {
					verticalRef.current = swiper;
				}}
				onSlideChange={handleStageSlideChange}
			>
				<SwiperSlide aria-hidden={stage !== 0} inert={stage !== 0}>
					<MediaStageView
						isActiveStage={stage === 0}
						mediaSlide={mediaSlide}
						media={media}
						analyzing={analyzing}
						error={error}
						headingRef={(element) => {
							stageHeadingRefs.current[0] = element;
						}}
						mediaSwiperRef={mediaRef}
						onSlideChange={setMediaSlide}
						onSelectMedia={selectMedia}
						onInspectDroppedFile={inspectDroppedFile}
						onUseMedia={() => moveStage(1)}
						onClearMedia={clearMedia}
					/>
				</SwiperSlide>

				<SwiperSlide aria-hidden={stage !== 1} inert={stage !== 1}>
					<ActionStageView
						isActiveStage={stage === 1}
						actionSlide={actionSlide}
						media={media}
						headingRef={(element) => {
							stageHeadingRefs.current[1] = element;
						}}
						actionSwiperRef={actionRef}
						onSlideChange={setActionSlide}
						onChooseAction={chooseAction}
						onPreviousStage={() => moveStage(0)}
					/>
				</SwiperSlide>

				<SwiperSlide aria-hidden={stage !== 2} inert={stage !== 2}>
					<ConfigureStageView
						media={media}
						action={action}
						jobState={jobState}
						jobId={jobId}
						destination={destination}
						choosingOutput={choosingOutput}
						audioExtractSettings={audioExtractSettings}
						audioTranscodeSettings={audioTranscodeSettings}
						audioReplaceSettings={audioReplaceSettings}
						secondaryAudioName={secondaryAudioName}
						audioReplaceErrors={audioReplaceErrors}
						videoTranscodeSettings={videoTranscodeSettings}
						videoTranscodeErrors={videoTranscodeErrors}
						videoTrimSettings={videoTrimSettings}
						videoTrimErrors={videoTrimErrors}
						videoResizeSettings={videoResizeSettings}
						videoResizeErrors={videoResizeErrors}
						videoCompressSettings={videoCompressSettings}
						videoCompressErrors={videoCompressErrors}
						videoWatermarkSettings={videoWatermarkSettings}
						watermarkImageName={watermarkImageName}
						videoWatermarkErrors={videoWatermarkErrors}
						videoSubtitlesSettings={videoSubtitlesSettings}
						subtitleFileName={subtitleFileName}
						videoSubtitlesErrors={videoSubtitlesErrors}
						frameSettings={frameSettings}
						settingsErrors={settingsErrors}
						hasSettingsError={hasSettingsError}
						progress={progress}
						outputFiles={outputFiles}
						error={error}
						headingRef={(element) => {
							stageHeadingRefs.current[2] = element;
						}}
						jobStateHeadingRef={(element) => {
							jobStateHeadingRef.current = element;
						}}
						onChangeAudioExtractSettings={
							handleAudioExtractSettingsChange
						}
						onChangeAudioTranscodeSettings={
							handleAudioTranscodeSettingsChange
						}
						onChangeAudioReplaceSettings={setAudioReplaceSettings}
						onSelectAudioFile={selectAudioFile}
						onChangeVideoTranscodeSettings={
							handleVideoTranscodeSettingsChange
						}
						onChangeVideoTrimSettings={setVideoTrimSettings}
						onChangeVideoResizeSettings={setVideoResizeSettings}
						onChangeVideoCompressSettings={setVideoCompressSettings}
						onChangeVideoWatermarkSettings={
							setVideoWatermarkSettings
						}
						onSelectImageFile={selectImageFile}
						onChangeVideoSubtitlesSettings={
							setVideoSubtitlesSettings
						}
						onSelectSubtitleFile={selectSubtitleFile}
						onChangeFrameSettings={setFrameSettings}
						onChooseOutput={chooseOutput}
						onStartExtraction={startExtraction}
						onRequestAbort={() => setConfirmOpen(true)}
						onRevealOutput={revealOutput}
						onResetJob={resetJob}
						onStartAnotherExtraction={returnToMediaSelection}
						onChooseAnotherMedia={returnToMediaSelection}
						onMoveStage={moveStage}
					/>
				</SwiperSlide>
			</Swiper>

			<ConfirmAbortDialog
				open={confirmOpen}
				onCancel={() => setConfirmOpen(false)}
				onConfirmStop={stopExtraction}
			/>
		</main>
	);
}
