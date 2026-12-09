import { describe, it, expect } from 'vitest';
import {
  decodeHtmlEntities,
  stripTrailingSource,
  classifyHeadline,
  parseRssXml,
} from '@/lib/news/service';

describe('Bullion RSS News Parser & Deduplication', () => {
  it('decodes CDATA wrappers and HTML entities cleanly', () => {
    expect(
      decodeHtmlEntities('<![CDATA[Gold &amp; Silver &#8216;surge&#8217; on MCX &mdash; report]]>')
    ).toBe("Gold & Silver 'surge' on MCX — report");
  });

  it('strips trailing publisher suffixes from Google News titles', () => {
    expect(
      stripTrailingSource('24K Gold climbs to fresh peak in Mumbai - Economic Times', 'Economic Times')
    ).toBe('24K Gold climbs to fresh peak in Mumbai');
  });

  it('classifies headlines into gold, silver, both, or market', () => {
    expect(classifyHeadline('24K Gold rate rises ₹1,200 in Delhi')).toBe('gold');
    expect(classifyHeadline('MCX Silver futures rally on solar demand')).toBe('silver');
    expect(classifyHeadline('Gold and Silver prices rebound after Fed minutes')).toBe('both');
    expect(classifyHeadline('RBI holds repo rate steady amid inflation cues')).toBe('market');
  });

  it('parses RSS XML items and produces distinct SHA-256 IDs even for shared title prefixes', () => {
    const sampleXml = `
      <rss version="2.0"><channel>
        <item>
          <title>Gold Rate Today: 24K touches ₹1.13 lakh in Mumbai - Livemint</title>
          <link>https://news.example.com/a1</link>
          <pubDate>Wed, 09 Dec 2026 06:00:00 GMT</pubDate>
          <source>Livemint</source>
        </item>
        <item>
          <title>Gold Rate Today: 22K surges ahead of festival demand - Economic Times</title>
          <link>https://news.example.com/a2</link>
          <pubDate>Wed, 09 Dec 2026 06:15:00 GMT</pubDate>
          <source>Economic Times</source>
        </item>
      </channel></rss>
    `;

    const items = parseRssXml(sampleXml);
    expect(items).toHaveLength(2);
    expect(items[0].id).not.toBe(items[1].id);
    expect(items[0].id).toHaveLength(16);
    expect(items[0].source).toBe('Livemint');
    expect(items[0].title).toBe('Gold Rate Today: 24K touches ₹1.13 lakh in Mumbai');
    expect(items[1].category).toBe('gold');
  });
});
