import { describe, expect, it } from 'vitest';
import {
  parse82cook,
  parseBobae,
  parseClien,
  parseInven,
  parseRuliweb,
  parseTodayhumor,
  parseTrends,
} from './parse.ts';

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

describe('more sources with comment counts (#294)', () => {
  const HUMOR = `<table><tr class="view list_tr_sisa" mn='1'><td class="no">1</td><td class="subject"><a href="/board/view.php?table=bestofbest&no=11&s_no=11&page=1" target="_top">정치 글</a><span class='list_memo_count_span'> [90]</span></td><td class="oknok">99</td></tr>
<tr class="view list_tr_humordata" mn='2'><td class="no">2</td><td class="subject"><a href="/board/view.php?table=bestofbest&no=12&s_no=12&page=1" target="_top">결혼식 축의금 5만원 &amp; 밥값</a><span class='list_memo_count_span'> [37]</span> <span style='color:#999'>3일</span></td><td class="name">x</td><td class="date">26/12/07 13:15</td><td class="hits">2684</td><td class="oknok">54</td></tr></table>`;
  it('reads 오늘의유머 best, skipping its politics board', () => {
    expect(parseTodayhumor(HUMOR)).toEqual([
      {
        source: '오늘의유머',
        title: '결혼식 축의금 5만원 & 밥값',
        url: 'https://www.todayhumor.co.kr/board/view.php?table=bestofbest&no=12',
        score: 54,
        comments: 37,
      },
    ]);
  });

  const INVEN = `<tr><td class="tit"><div class="text-wrap"><div><a class="subject-link" href="https://www.inven.co.kr/board/webzine/2097/2760580?my=chu"> <span class="category">[이슈]</span> 회사 회식 강제 참석 맞나요 </a></div> <span data-opinion-bbs-uid="2760580" class="con-comment">[14]</span></div></td></tr>
<tr><td class="tit"><div class="text-wrap"><div><a class="subject-link" href="https://www.inven.co.kr/board/webzine/2097/2760581?my=chu"> 댓글 없는 글 </a></div></div></td></tr>`;
  it('reads 인벤 오픈이슈갤러리 with its comment count (0 when none)', () => {
    expect(parseInven(INVEN)).toEqual([
      {
        source: '인벤',
        title: '회사 회식 강제 참석 맞나요',
        url: 'https://www.inven.co.kr/board/webzine/2097/2760580',
        score: 14,
        comments: 14,
      },
      {
        source: '인벤',
        title: '댓글 없는 글',
        url: 'https://www.inven.co.kr/board/webzine/2097/2760581',
        score: 0,
        comments: 0,
      },
    ]);
  });

  const COOK = `<table><tr class="noticeList"><td></td><td class="title"><a class="bbs_title_word" href="read.php?bn=15&num=1&page=1"><b>공지</b></a></td><td class="numbers">201,525</td></tr>
<tr> <td class="numbers"><a href="read.php?bn=15&num=4266588&page=1" class="photolink">1856249</a></td> <td class="title"><a  href="read.php?bn=15&num=4266588&page=1">시댁 김장 안 가면 이상한가요</a> </td> <td class="user_function">...</td> <td class="regdate numbers" title="2026-12-07 14:01:54"> 14:01:54</td> <td class="numbers">1,186</td> </tr></table>`;
  it('reads 82쿡 자유게시판 by views, without notices', () => {
    expect(parse82cook(COOK)).toEqual([
      {
        source: '82쿡',
        title: '시댁 김장 안 가면 이상한가요',
        url: 'https://www.82cook.com/entiz/read.php?bn=15&num=4266588',
        score: 1186,
      },
    ]);
  });
});
