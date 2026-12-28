import { describe, expect, it } from 'vitest';
import { getHostReportUrl, getReportMailto } from '../report-links';
import { parseVideoSource, type VideoSource } from '../video-sources';

describe('getHostReportUrl', () => {
  it("opens the host's report page, or the source itself when the host is not a known one", () => {
    const reportUrl = (url: string) => getHostReportUrl(parseVideoSource(url) as VideoSource);
    expect(reportUrl('https://youtu.be/aqz-KE-bpKQ')).toContain('support.google.com/youtube');
    expect(reportUrl('https://vimeo.com/76979871')).toContain('help.vimeo.com');
    expect(reportUrl('https://example.com/video.mp4')).toBe('https://example.com/video.mp4');
  });
});

describe('getReportMailto', () => {
  it('fills in the subject and the page, with spaces a mail app reads', () => {
    expect(getReportMailto('abuse@example.com', 'WeTube report', 'https://wetube.example/#/@a.bso/v/Qm')).toBe(
      'mailto:abuse@example.com?subject=WeTube%20report&body=https%3A%2F%2Fwetube.example%2F%23%2F%40a.bso%2Fv%2FQm%0A%0A',
    );
  });
});
