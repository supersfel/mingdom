import { describe, expect, it } from 'vitest';
import { parseBobae, parseClien, parseRuliweb, parseTrends } from './parse.ts';

// Small stand-ins shaped like each site's list markup (no real posts or nicknames are stored).
const RULIWEB = `
<tr class="table_body blocktarget best_top_row">
  <td class="subject">
    <a class="subject_link deco flex center" href="/best/board/300143/read/111?m=humor">
      <span style="x">1</span>
      <strong class="text_over">편의점 &amp; 신상 디저트 품절</strong>
      <span class="num_reply flex_item_1"> (58)</span>
    </a>
  </td>
  <td class="writer text_over screen_out">someone</td>
  <td class="recomd">
    40 </td>
</tr>
<tr class="table_body blocktarget">
  <td class="subject">
    <a class="subject_link deco flex center" href="/best/board/300143/read/222?m=humor">
      <strong class="text_over">첫눈 예보</strong>
    </a>
  </td>
  <td class="recomd">7</td>
</tr>
<tr class="table_body blocktarget mode_list">
  <td class="subject">
    <a class="subject_link deco flex center" href="/best/board/300082/read/333?m=all&t=now">
      <span class="text_over">
        목록형 글 제목     </span>
      <span class="num_reply flex_item_1"> (3)</span>
    </a>
  </td>
  <td class="recomd">
    4    </td>
</tr>`;

const CLIEN = `
<div class="list_item notice" data-role="list-row">
  <a class="list_subject" href="/service/board/annonce/1">공지</a>
</div>
<div class="list_item symph_row  " data-role="list-row" data-author-id=x data-board-sn=19303488 data-comment-count=15>
  <div class="list_symph view_symph" data-role="list-like-count"><span>18</span></div>
  <div class="list_title">
    <a class="list_subject" href="/service/board/park/19303488?od=T31&amp;po=0">
      <span class="subject_fixed" data-role="list-title-text" title="지하철 백팩 논쟁 &quot;앞으로 메자&quot;">
        지하철 백팩 논쟁 "앞으로 메자"
      </span>
    </a>
  </div>
</div>
<div class="list_item symph_row" data-role="list-row" data-board-sn=2 data-comment-count=3>
  <a class="list_subject" href="/service/board/park/2?od=T31">
    <span class="subject_fixed" title="좋아요 없는 글">좋아요 없는 글</span>
  </a>
</div>`;

const BOBAE = `
<tr itemscope itemtype="http://schema.org/Article">
  <td class="pl14">
    <a class="bsubject" style="padding:0" href="/view?code=best&No=1052910&vdate=" title="쓰레드 댓글로 불타는 글" itemprop="name">쓰레드 댓글로 불타는 글</a>
    <a href="/view?code=best&No=1052910&cmt=1"><span class="Comment">(<strong class="totreply">22</strong>)</span></a>
  </td>
  <td class="recomm">
    <font style="color:#ff7234;font-weight:bold;">87</font><font color="#999999"></font>
  </td>
</tr>`;

const TRENDS = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:ht="https://trends.google.com/trending/rss" version="2.0"><channel>
  <item>
    <title>국민연금공단</title>
    <ht:approx_traffic>1,000+</ht:approx_traffic>
    <ht:news_item><ht:news_item_title>&quot;연금 &apos;0원&apos;&quot; 직장인 날벼락</ht:news_item_title>
      <ht:news_item_url>https://news.example/1</ht:news_item_url></ht:news_item>
  </item>
  <item>
    <title>첫눈</title>
    <ht:approx_traffic>20000+</ht:approx_traffic>
  </item>
</channel></rss>`;

describe('parseRuliweb', () => {
  it('reads title, absolute link and likes from the best list', () => {
    expect(parseRuliweb(RULIWEB)).toEqual([
      {
        source: '루리웹',
        title: '편의점 & 신상 디저트 품절',
        url: 'https://bbs.ruliweb.com/best/board/300143/read/111',
        score: 40,
      },
      {
        source: '루리웹',
        title: '첫눈 예보',
        url: 'https://bbs.ruliweb.com/best/board/300143/read/222',
        score: 7,
      },
      {
        source: '루리웹',
        title: '목록형 글 제목',
        url: 'https://bbs.ruliweb.com/best/board/300082/read/333',
        score: 4,
      },
    ]);
  });
  it('gives nothing for an unrelated page', () => {
    expect(parseRuliweb('<html>점검 중</html>')).toEqual([]);
  });
});

describe('parseClien', () => {
  it('reads board posts with likes and skips notices', () => {
    expect(parseClien(CLIEN)).toEqual([
      {
        source: '클리앙',
        title: '지하철 백팩 논쟁 "앞으로 메자"',
        url: 'https://www.clien.net/service/board/park/19303488',
        score: 18,
      },
      {
        source: '클리앙',
        title: '좋아요 없는 글',
        url: 'https://www.clien.net/service/board/park/2',
        score: 0,
      },
    ]);
  });
});

describe('parseBobae', () => {
  it('reads the best list', () => {
    expect(parseBobae(BOBAE)).toEqual([
      {
        source: '보배드림',
        title: '쓰레드 댓글로 불타는 글',
        url: 'https://www.bobaedream.co.kr/view?code=best&No=1052910',
        score: 87,
      },
    ]);
  });
});

describe('parseTrends', () => {
  it('turns each search trend into a post with its traffic and news headlines', () => {
    const out = parseTrends(TRENDS);
    expect(out).toEqual([
      {
        source: '구글 트렌드',
        title: '국민연금공단',
        url: 'https://news.example/1',
        score: 1000,
        related: ['"연금 \'0원\'" 직장인 날벼락'],
      },
      {
        source: '구글 트렌드',
        title: '첫눈',
        url: 'https://trends.google.com/trending?geo=KR',
        score: 20000,
        related: [],
      },
    ]);
  });
});
