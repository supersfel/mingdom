/**
 * Short Japanese lines to show staff on the phone (#358): polite, everyday, one job each.
 * `ko` is what it means, shown small under the Japanese.
 */
export interface Phrase {
  id: string;
  emoji: string;
  ko: string;
  ja: string;
}

export const PHRASES: Phrase[] = [
  { id: 'toilet', emoji: '🚻', ko: '화장실은 어디예요?', ja: 'トイレはどこですか？' },
  { id: 'this', emoji: '👉', ko: '이거 주세요', ja: 'これをください' },
  { id: 'people', emoji: '👩‍👦', ko: '두 명이에요', ja: '二人です' },
  { id: 'check', emoji: '🧾', ko: '계산해 주세요', ja: 'お会計をお願いします' },
  { id: 'card', emoji: '💳', ko: '카드 돼요?', ja: 'カードは使えますか？' },
  { id: 'receipt', emoji: '📄', ko: '영수증 주세요', ja: 'レシートをください' },
  { id: 'bag', emoji: '🛍️', ko: '봉투는 필요 없어요', ja: '袋はいりません' },
  { id: 'station', emoji: '🚉', ko: '이 역에 가고 싶어요', ja: 'この駅に行きたいです' },
  { id: 'taxi', emoji: '🚕', ko: '여기로 가 주세요', ja: 'ここまでお願いします' },
  { id: 'luggage', emoji: '🧳', ko: '짐 맡아 주실 수 있어요?', ja: '荷物を預かってもらえますか？' },
  { id: 'photo', emoji: '📷', ko: '사진 좀 찍어 주실래요?', ja: '写真を撮っていただけますか？' },
  { id: 'slow', emoji: '🐢', ko: '천천히 말해 주세요', ja: 'ゆっくり話してください' },
  { id: 'korean', emoji: '🇰🇷', ko: '한국어 메뉴 있어요?', ja: '韓国語のメニューはありますか？' },
  { id: 'thanks', emoji: '🙏', ko: '감사합니다', ja: 'ありがとうございます' },
];
