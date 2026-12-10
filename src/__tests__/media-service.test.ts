/** @jest-environment node */
import path from 'node:path';
import { dialog, shell } from 'electron';
import type { BrowserWindow, WebContents } from 'electron';
import {
	isValidJobId,
	MediaService,
	validateAudioExtractSettings,
	validateAudioReplaceSettings,
	validateFrameSettings,
	validateVideoCompressSettings,
	validateVideoResizeSettings,
	validateVideoTranscodeSettings,
	validateMediaTrimSettings,
	validateVideoWatermarkSettings,
	validateVideoSubtitlesSettings,
} from '../main/media-service';

jest.mock('electron', () => ({
	dialog: {
		showSaveDialog: jest.fn(),
		showOpenDialog: jest.fn(),
	},
	shell: { openPath: jest.fn(), showItemInFolder: jest.fn() },
}));

describe('MediaService validation', () => {
	it('accepts only opaque well-formed extraction job IDs', () => {
		expect(isValidJobId('job-a1b2C3')).toBe(true);
		expect(isValidJobId('a1b2C3')).toBe(false);
		expect(isValidJobId('')).toBe(false);
	});

	it('validates JPG settings and rejects conflicting invalid values', () => {
		expect(
			validateFrameSettings({
				samplingMode: 'frameCount',
				samplingValue: 10,
				startSeconds: 0,
				durationSeconds: 5,
				size: '1280x720',
			}),
		).toBeNull();

		expect(
			validateFrameSettings({
				samplingMode: 'percentage',
				samplingValue: 101,
			}),
		).toMatch(/Percentage sampling/);

		expect(
			validateFrameSettings(
				{ samplingMode: 'percentage', samplingValue: 25 },
				null,
			),
		).toMatch(/known media duration/);

		expect(
			validateFrameSettings({
				samplingMode: 'timeInterval',
				samplingValue: -1,
			}),
		).toMatch(/positive number/);

		expect(validateFrameSettings(undefined)).toMatch(
			/settings are required/,
		);
	});

	it('uses the native audio picker and binds its destination to a job ID', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/clip.mp4',
				metadata: { path: '/media/clip.mp4', audioCodec: 'aac' },
			},
		});
		(dialog.showSaveDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePath: '/output.v1/clip.wav',
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-output1',
			'audio-extract',
			'mp3',
		);

		expect(destination).toBe(path.join('/output.v1', 'clip.mp3'));
		expect(dialog.showSaveDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				title: 'Choose MP3 destination',
				defaultPath: path.join('/media', 'clip.mp3'),
				filters: [{ name: 'MP3 audio', extensions: ['mp3'] }],
			}),
		);
		const result = await service.start(
			{} as BrowserWindow,
			{} as WebContents,
			{
				jobId: 'job-other1',
				kind: 'audio-extract',
				settings: { format: 'mp3', bitrate: '192k', sampleRate: 44100 },
			},
			jest.fn(),
		);
		expect(result).toEqual({
			status: 'error',
			message: 'Choose a matching output destination before extraction.',
		});
	});

	it('validates audio extract and replace/mix settings', () => {
		expect(
			validateAudioExtractSettings({
				format: 'flac',
				sampleRate: 48000,
			}),
		).toBeNull();
		expect(
			validateAudioExtractSettings({
				format: 'wma' as 'mp3',
			}),
		).toMatch(/valid audio output format/i);

		expect(validateAudioReplaceSettings(undefined)).toMatch(/required/i);
		expect(
			validateAudioReplaceSettings({
				audioPath: '',
				mode: 'replace',
			}),
		).toMatch(/Choose an audio file/i);
		expect(
			validateAudioReplaceSettings({
				audioPath: '/tmp/not-audio.txt',
				mode: 'replace',
			}),
		).toMatch(/Unsupported audio file type/i);
	});

	it('chooses the requested audio conversion format and preserves source channels', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/song.mp3',
				metadata: {
					path: '/media/song.mp3',
					audioCodec: 'mp3',
					videoCodec: null,
				},
			},
		});
		(dialog.showSaveDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePath: '/out/song.wav',
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-audtrans1',
			'audio-transcode',
			'flac',
		);
		expect(destination).toBe(path.join('/out', 'song.flac'));
		expect(dialog.showSaveDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				title: 'Choose FLAC destination',
				defaultPath: path.join('/media', 'song.flac'),
				filters: [{ name: 'FLAC audio', extensions: ['flac'] }],
			}),
		);

		const args = (
			service as unknown as {
				buildJobArgs: (
					request: {
						jobId: string;
						kind: 'audio-transcode';
						settings: {
							format: 'flac';
							sampleRate: 48000;
						};
					},
					output: string,
				) => string[];
			}
		).buildJobArgs(
			{
				jobId: 'job-audtrans1',
				kind: 'audio-transcode',
				settings: { format: 'flac', sampleRate: 48000 },
			},
			destination!,
		);
		expect(args).toEqual([
			'-hide_banner',
			'-y',
			'-i',
			'/media/song.mp3',
			'-map',
			'0:a:0',
			'-vn',
			'-ar',
			'48000',
			'-c:a',
			'flac',
			destination,
		]);
		expect(args).not.toContain('-ac');
	});

	it('rejects audio conversion when the source includes video', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/clip.mp4',
				metadata: {
					path: '/media/clip.mp4',
					audioCodec: 'aac',
					videoCodec: 'h264',
				},
			},
		});

		const result = await service.start(
			{} as BrowserWindow,
			{} as WebContents,
			{
				jobId: 'job-audtrans2',
				kind: 'audio-transcode',
				settings: { format: 'mp3' },
			},
			jest.fn(),
		);
		expect(result).toEqual({
			status: 'error',
			message: 'Audio format conversion requires an audio-only file.',
		});
	});

	it('chooses container-matched output for mute and replace-audio jobs', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/clip.mkv',
				metadata: {
					path: '/media/clip.mkv',
					videoCodec: 'h264',
					audioCodec: 'aac',
				},
			},
		});
		(dialog.showSaveDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePath: '/out/clip-muted.mp4',
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-mute1',
			'audio-mute',
		);

		expect(destination).toBe(path.join('/out', 'clip-muted.mkv'));
		expect(dialog.showSaveDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				title: 'Choose muted video destination',
				defaultPath: path.join('/media', 'clip-muted.mkv'),
				filters: [{ name: 'MKV video', extensions: ['mkv'] }],
			}),
		);
	});

	it('chooses JPG destination for cover extraction and rejects missing cover art', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/song.mp3',
				metadata: {
					path: '/media/song.mp3',
					videoCodec: null,
					audioCodec: 'mp3',
					hasCover: false,
				},
			},
		});
		(dialog.showSaveDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePath: '/out/song-cover.png',
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-cover1',
			'cover-jpg',
		);

		expect(destination).toBe(path.join('/out', 'song-cover.jpg'));
		expect(dialog.showSaveDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				defaultPath: path.join('/media', 'song-cover.jpg'),
			}),
		);
		const result = await service.start(
			{} as BrowserWindow,
			{} as WebContents,
			{ jobId: 'job-cover1', kind: 'cover-jpg' },
			jest.fn(),
		);
		expect(result).toEqual({
			status: 'error',
			message: 'The selected media does not contain cover art.',
		});
	});

	it('validates video transcode, trim, resize, and compress settings', () => {
		expect(
			validateVideoTranscodeSettings({
				container: 'webm',
				videoCodec: 'libvpx-vp9',
				resolution: '1280x720',
				crf: 28,
			}),
		).toBeNull();
		expect(
			validateVideoTranscodeSettings({
				container: 'mp4',
				videoCodec: 'libvpx-vp9',
			}),
		).toMatch(/not supported/i);

		expect(
			validateMediaTrimSettings({ startSeconds: 2, endSeconds: 8 }, 10),
		).toBeNull();
		expect(
			validateMediaTrimSettings({ startSeconds: 8, endSeconds: 5 }, 10),
		).toMatch(/greater than start time/i);

		expect(
			validateVideoResizeSettings({ mode: 'resize', width: 1280 }),
		).toBeNull();
		expect(validateVideoResizeSettings({ mode: 'resize' })).toMatch(
			/at least width or height/i,
		);

		expect(
			validateVideoCompressSettings(
				{ mode: 'targetSize', targetSizeMb: 10 },
				30,
			),
		).toBeNull();
		expect(
			validateVideoCompressSettings(
				{ mode: 'targetSize', targetSizeMb: 10 },
				null,
			),
		).toMatch(/known media duration/i);
	});

	it('chooses container-specific destination for video transcode jobs', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/clip.mp4',
				metadata: { path: '/media/clip.mp4', videoCodec: 'h264' },
			},
		});
		(dialog.showSaveDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePath: '/out/clip.mp4',
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-trans1',
			'video-transcode',
			undefined,
			'webm',
		);
		expect(destination).toBe(path.join('/out', 'clip.webm'));
		expect(dialog.showSaveDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({
				defaultPath: path.join('/media', 'clip.webm'),
			}),
		);
	});

	it('validates PNG/WebP frame formats, watermark, and subtitle settings', () => {
		expect(
			validateFrameSettings({
				format: 'webp',
				samplingMode: 'frameCount',
				samplingValue: 5,
			}),
		).toBeNull();
		expect(
			validateFrameSettings({
				format: 'bmp' as 'jpg',
				samplingMode: 'frameCount',
				samplingValue: 5,
			}),
		).toMatch(/valid frame output format/i);

		expect(
			validateVideoWatermarkSettings({
				mode: 'text',
				text: 'Ganzo',
				opacity: 0.8,
				fontSize: 32,
			}),
		).toBeNull();
		expect(
			validateVideoWatermarkSettings({
				mode: 'text',
				text: '   ',
			}),
		).toMatch(/Enter watermark text/i);
		expect(
			validateVideoWatermarkSettings({
				mode: 'image',
				imagePath: '/tmp/logo.txt',
			}),
		).toMatch(/Unsupported image type/i);

		expect(
			validateVideoSubtitlesSettings({
				subtitlePath: '',
				mode: 'burn',
			}),
		).toMatch(/Choose a subtitle file/i);
	});

	it('requires matching JPEG destinations and rejects JPG settings before start', async () => {
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			selected: {
				path: '/media/clip.mp4',
				metadata: { path: '/media/clip.mp4', durationSeconds: 10 },
			},
		});
		(dialog.showOpenDialog as jest.Mock).mockResolvedValue({
			canceled: false,
			filePaths: ['/output/frames'],
		});

		const destination = await service.chooseOutput(
			{} as BrowserWindow,
			'job-frames1',
			'frames-jpg',
		);
		expect(destination).toBe('/output/frames');
		expect(dialog.showOpenDialog).toHaveBeenCalledWith(
			expect.any(Object),
			expect.objectContaining({ defaultPath: '/media' }),
		);

		const invalid = await service.start(
			{} as BrowserWindow,
			{} as WebContents,
			{
				jobId: 'job-frames1',
				kind: 'frames-jpg',
				settings: { samplingMode: 'percentage', samplingValue: 101 },
			},
			jest.fn(),
		);
		expect(invalid.status).toBe('error');
		expect(invalid).toMatchObject({
			message: 'Percentage sampling must be between 0 and 100.',
		});
	});

	it('aborts only the owning active job and rejects foreign reveals', () => {
		const sender = {} as WebContents;
		const process = { kill: jest.fn() };
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			activeJob: {
				id: 'job-abort1',
				sender,
				process,
				kind: 'audio-extract',
				outputs: [],
				aborted: false,
				existingFrameFiles: new Set(),
			},
		});

		service.abort(sender, 'job-abort1');
		expect(process.kill).toHaveBeenCalledWith('SIGKILL');
		expect(
			(service as unknown as { activeJob?: { aborted: boolean } })
				.activeJob?.aborted,
		).toBe(true);

		expect(() => service.abort({} as WebContents, 'job-abort1')).toThrow(
			'Unknown or foreign extraction job.',
		);
	});

	it('reveals MP3 files and JPG folders only for the completing sender', () => {
		const sender = {} as WebContents;
		const service = new MediaService('/fake/ffmpeg');
		Object.assign(service, {
			completedJobs: new Map([
				[
					'job-showmp1',
					{
						kind: 'audio-extract',
						outputs: ['/tmp/clip.mp3'],
						sender,
					},
				],
				[
					'job-showjp1',
					{
						kind: 'frames-jpg',
						outputs: ['/tmp/frames/frame-000001.jpg'],
						directory: '/tmp/frames',
						sender,
					},
				],
			]),
		});

		jest.spyOn(require('node:fs'), 'existsSync').mockReturnValue(true);
		service.reveal(sender, 'job-showmp1');
		expect(shell.showItemInFolder).toHaveBeenCalledWith('/tmp/clip.mp3');
		service.reveal(sender, 'job-showjp1');
		expect(shell.openPath).toHaveBeenCalledWith('/tmp/frames');

		expect(() => service.reveal({} as WebContents, 'job-showmp1')).toThrow(
			'Unknown or foreign extraction job.',
		);
	});
});
