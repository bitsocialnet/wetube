import type { VideoSource, VideoSourceKind } from './video-sources';

// Where each host takes reports. WeTube stores no video, so only the host can take a file down.
const HOST_REPORT_URLS: Partial<Record<VideoSourceKind, string>> = {
  youtube: 'https://support.google.com/youtube/answer/2802027',
  vimeo: 'https://help.vimeo.com/hc/en-us/articles/12426004118417-Report-Abuse-and-Violations',
  odysee: 'https://help.odysee.tv/communityguidelines/',
  streamable: 'https://support.streamable.com/',
  bitchute: 'https://support.bitchute.com/policy/guidelines',
};

/** The page to report a source's video on: the host's own report page, or the source itself. */
export const getHostReportUrl = (source: VideoSource) => HOST_REPORT_URLS[source.kind] ?? source.url;

/** An email with the address of what it is about, which reports often forget. */
export const getReportMailto = (address: string, subject: string, about: string) =>
  `mailto:${address}?${new URLSearchParams({ subject, body: `${about}\n\n` }).toString().replaceAll('+', '%20')}`;
