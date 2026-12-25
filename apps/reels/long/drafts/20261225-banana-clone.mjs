// Builds the JSON (kept as a script so the image names stay readable).
const GM = 'File:Approximately 30 Gros Michel Bananas.jpg';
const FW1 = "File:Banana ('Gros Michel') Fusarium wilt, experimentally induced.jpg";
const FW2 = "File:Banana (variety- Koa e' Kea)- Fusarium wilt (Panama disease).jpg";
const FW3 = 'File:Banana (Variety- Koa e Kea)- Fusarium wilt (Panama disease) - 40318106271.jpg';
const FW4 = 'File:Banana (Variety- Koa e Kea)- Fusarium wilt (Panama disease) - 26445956338.jpg';
const FW5 = 'File:Banana (Variety- Koa e Kea)- Fusarium wilt (Panama disease) - 26445953438.jpg';
const FW6 = 'File:Banana (Variety- Koa e Kea)- Fusarium wilt (Panama disease) - 40318102211.jpg';
const UF1 = 'File:Trabajador United Fruit Company, 1913.tif';
const UF2 = 'File:Map of United Fruit Company Steam Ship Routes.png';
const UF4 = 'File:United Fruit Ad 1916.jpg';
const UF5 = 'File:United Fruit Co to Jamaica.jpg';
const SD1 =
  'File:Starr-140925-1945-Musa balbisiana-fruit showing seeds-Pali o Waipio Huelo-Maui (24950897110).jpg';
const SD2 =
  'File:Starr-140925-1946-Musa balbisiana-fruit showing seeds-Pali o Waipio Huelo-Maui (25220226346).jpg';
const SD3 =
  'File:Starr-140925-1949-Musa balbisiana-seeds-Pali o Waipio Huelo-Maui (25128230992).jpg';
const B1 = 'File:Banana, Congo.jpg';
const B2 = 'File:Banana Street Vendor Kenya.jpg';
const B3 = 'File:Banana tree view at House.jpg';
const B4 = 'File:Kadalikkula.JPG';
const FL1 = 'File:A banana flower,a banana blossom or banana heart.jpg';
const FL2 = 'File:Flower Banana.jpg';
const PL1 = 'File:Cuba - View of a banana plantation 01.jpg';
const PL2 = 'File:Cuba - View of a banana plantation 02.jpg';
const PL3 = "File:A Smith's banana plantation near Palmwoods, Blackall Range, circa 1899.jpg";
const PL4 = 'File:Banana Plantation Panabo City.jpg';
const PL5 =
  'File:A great banana plantation near Port Limon, Costa Rica, photo from The Encyclopedia of Food by Artemas Ward.jpg';
const PL6 = 'File:PSM V84 D302 1 Banana plantation.jpg';
const PL7 = 'File:Banana plantation with coffee.jpg';
const H1 = 'File:Cavendish-type banana.jpg';
const H2 =
  'File:Starr-180319-2672-Musa x paradisiaca-with ripe bunch ready to harvest-Hawea Pl Olinda-Maui (39431301550).jpg';
const H3 =
  'File:Starr-130312-2408-Musa x paradisiaca-Largo fruit bunch harvested-Pali o Waipio Huelo-Maui (25089022482).jpg';
const H4 =
  'File:Starr-101105-5269-Musa x paradisiaca-Hawaiian Tall Apple patch with Forest harvesting bunches-Olinda-Maui (25030243876).jpg';
const H5 = 'File:Matooke in the garden 06.jpg';
const CH1 = 'File:Chatsworth House - 03.jpg';
const CH2 = 'File:Chatsworth House (32304323297).jpg';
const M1 = 'File:Banana Market in Taichu.jpg';
const M2 = 'File:Banana market in Taichu circa 1930.jpg';
const M3 = 'File:Colombian market bananas.jpg';
const M4 = 'File:Banana packing inspection at the market in Taichu circa 1930.jpg';
const M5 = 'File:India - Koyambedu Market - Banana 08 (3986943802).jpg';

const L = (say, image, note) => (note ? { say, image, note } : { say, image });

export default {
  title: '바나나는 왜 전부 같은 맛일까? 마트 바나나가 사실 복제품인 이유',
  hook: '한국 마트에서 사든, 미국이나 유럽에서 사든, 바나나 맛은 거의 똑같죠. 그건 우연이 아니라, 세계 바나나 상당수가 사실상 같은 유전자를 가진 복제품이기 때문이에요.',
  chapters: [
    {
      title: '바나나 나무는 나무가 아니다',
      lines: [
        L(
          '먼저 의외의 사실 하나부터 볼게요. 우리가 바나나 나무라고 부르는 건, 식물학적으로는 나무가 아니에요.',
          B3,
        ),
        L(
          '줄기처럼 보이는 부분은 잎자루가 겹겹이 말려서 만들어진 가짜 줄기예요. 그래서 바나나는 세상에서 가장 큰 풀 가운데 하나로 꼽혀요.',
          B4,
          '거대한 풀',
        ),
        L('이 풀은 꽃을 한 번 피우고 열매를 맺고 나면, 그 줄기는 말라 죽어요.', FL1),
        L('대신 땅속 뿌리줄기에서 새 싹이 올라오고, 그 싹이 다음 해의 바나나가 돼요.', H5),
        L('꽃을 자세히 보면, 커다란 자주색 꽃싸개 안쪽에 작은 꽃들이 줄지어 숨어 있어요.', FL2),
        L('이 작은 꽃 하나하나가 나중에 바나나 한 개가 되고, 꽃 한 줄이 바나나 한 손이 돼요.', H2),
        L(
          '우리가 한 손이라고 부르는 덩어리가 여러 개 모인 게 한 송이예요. 큰 송이는 무게가 수십 킬로그램에 이르기도 해요.',
          H3,
        ),
        L(
          '그런데 여기서 이상한 점이 있어요. 우리가 먹는 바나나를 잘라 보면, 씨가 보이지 않죠.',
          M3,
        ),
        L('가운데 까만 점처럼 보이는 건 씨가 되다 만 흔적일 뿐, 심어도 싹이 나지 않아요.', H1),
        L(
          '씨가 없는데, 바나나는 대체 어떻게 대를 이어 왔을까요? 이 질문이 오늘 이야기의 핵심이에요.',
          B2,
        ),
      ],
    },
    {
      title: '씨 없는 바나나의 비밀',
      lines: [
        L(
          '야생 바나나는 원래 씨가 가득했어요. 동남아시아의 야생 바나나를 자르면, 딱딱하고 까만 씨가 과육 사이를 꽉 채우고 있어요.',
          SD1,
          '야생 바나나',
        ),
        L(
          '이런 바나나는 씨 때문에 먹기가 아주 불편해요. 과육보다 씨를 뱉는 게 더 일일 정도예요.',
          SD2,
        ),
        L(
          '그런데 아주 오래전, 염색체가 세 벌인 돌연변이 바나나가 나타났어요. 보통 생물은 염색체를 두 벌씩 가지고 있죠.',
          SD3,
          '염색체 3벌',
        ),
        L(
          '염색체가 홀수인 세 벌이면, 꽃가루와 밑씨가 제대로 짝을 맞추지 못해서 씨가 거의 생기지 않아요.',
          FL1,
        ),
        L(
          '그런데도 열매는 맺혀요. 수정 없이도 열매가 커지는 성질이 있어서, 씨 없는 말랑한 과육만 자라는 거예요.',
          H1,
        ),
        L(
          '씨 없는 수박이나 씨 없는 포도를 일부러 만드는 것도 비슷한 원리를 이용한 거예요. 바나나는 그 일이 자연에서 먼저 일어난 셈이죠.',
          M3,
        ),
        L(
          '사람들은 당연히 이 바나나를 좋아했겠죠. 문제는 씨가 없으니 씨를 뿌려서 늘릴 수가 없다는 거였어요.',
          B2,
        ),
        L(
          '그래서 농부들은 땅속에서 올라온 새 싹을 떼어 다른 곳에 옮겨 심었어요. 이걸 포기나누기라고 해요.',
          H5,
          '포기나누기',
        ),
        L(
          '요즘 대형 농장에서는 실험실에서 조직 배양으로 묘목을 대량으로 키워 심는 경우가 많아요.',
          PL4,
        ),
        L(
          '어느 방법이든 결과는 같아요. 새로 자란 바나나는 부모와 유전자가 똑같은 복제품이에요.',
          PL1,
        ),
        L(
          '그러니까 같은 품종의 바나나밭 전체가, 사실상 한 그루를 수없이 복사해 놓은 것과 같아요.',
          PL7,
          '밭 전체가 복제품',
        ),
        L(
          '맛이 늘 똑같은 이유가 바로 여기에 있어요. 그리고 이 장점이, 나중에 아주 큰 약점이 돼요.',
          M5,
        ),
      ],
    },
    {
      title: '할아버지 세대의 바나나, 그로 미셸',
      lines: [
        L(
          '지금 우리가 먹는 바나나는, 사실 1950년대까지만 해도 세계 시장의 주인공이 아니었어요.',
          GM,
        ),
        L(
          '그때 수출용 바나나의 대표는 그로 미셸이라는 품종이었어요. 프랑스어로 큰 미셸이라는 뜻이에요.',
          GM,
          '그로 미셸',
        ),
        L(
          '그로 미셸은 껍질이 두꺼워서 멀리 배로 실어 날라도 잘 멍들지 않았고, 향이 진하다는 평을 들었어요.',
          UF2,
        ),
        L(
          '미국의 큰 과일 회사들은 중앙아메리카에 거대한 농장을 만들고, 이 바나나를 배에 실어 미국과 유럽으로 보냈어요.',
          PL5,
        ),
        L(
          '1910년대에 찍힌 농장 노동자 사진을 보면, 사람 키보다 큰 바나나 송이를 어깨에 지고 나르고 있어요.',
          UF1,
        ),
        L(
          '광고도 활발했어요. 바나나는 값싸고 영양 많은 과일로 홍보되면서 식탁에 빠르게 퍼졌어요.',
          UF4,
        ),
        L(
          '배편 노선도를 보면, 카리브해의 항구들과 미국 도시들이 바나나를 실어 나르는 배로 촘촘히 이어져 있었어요.',
          UF5,
        ),
        L('끝없이 펼쳐진 농장에는 오직 그로 미셸 한 품종만 빽빽하게 심겨 있었어요.', PL6),
        L(
          '효율로만 보면 완벽했죠. 그런데 모든 나무가 같은 유전자라는 건, 같은 병에 한꺼번에 무너질 수 있다는 뜻이기도 했어요.',
          PL3,
        ),
      ],
    },
    {
      title: '파나마병이 모든 것을 바꾸다',
      lines: [
        L(
          '그 병의 이름은 파나마병이에요. 흙 속에 사는 곰팡이가 뿌리로 들어와 바나나를 시들게 만드는 병이에요.',
          FW1,
          '파나마병',
        ),
        L(
          '곰팡이는 물과 양분이 지나가는 통로를 막아요. 그러면 잎이 노랗게 변하다가 축 늘어지고, 결국 식물 전체가 말라 죽어요.',
          FW2,
        ),
        L(
          '줄기를 잘라 보면 속이 갈색이나 붉은 줄무늬로 변해 있어요. 곰팡이가 통로를 따라 퍼진 흔적이에요.',
          FW6,
        ),
        L(
          '더 무서운 건, 이 곰팡이가 흙 속에서 수십 년을 살아남는다는 거예요. 한 번 병이 돈 밭은 다시 쓰기가 어려워요.',
          FW3,
          '흙 속에서 수십 년',
        ),
        L(
          '흙이 묻은 신발이나 농기구, 묘목에 실려서 곰팡이는 이 농장에서 저 농장으로 옮겨 갔어요.',
          FW4,
        ),
        L(
          '이 병은 1890년대에 파나마에서 크게 보고되면서 파나마병이라는 이름이 붙었고, 이후 중남미 곳곳의 농장으로 번졌어요.',
          PL6,
        ),
        L('복제품만 심어 놓은 그로 미셸 농장들은, 병 앞에서 버틸 방법이 없었어요.', PL7),
        L(
          '기록에 따르면 병에 강한 다른 품종은 1910년 무렵에 이미 알려져 있었어요. 하지만 회사들은 바꾸기를 미뤘어요.',
          FW5,
        ),
        L(
          '대신 병이 돈 밭을 버리고 새 숲을 개간해 농장을 옮기는 방식으로 버텼어요. 그 과정에서 넓은 숲이 사라졌어요.',
          PL5,
        ),
        L(
          '결국 1950년대 후반이 되어서야 회사들은 품종을 바꾸기 시작했고, 1960년 무렵 수출용 그로 미셸은 거의 사라졌어요.',
          FW6,
          '1960년 무렵',
        ),
        L(
          '지금도 그로 미셸은 일부 지역에서 소규모로 키우지만, 세계 시장의 주인공 자리는 완전히 내줬어요.',
          GM,
        ),
      ],
    },
    {
      title: '구원 투수 캐번디시',
      lines: [
        L(
          '그 자리를 차지한 게 지금 마트의 바나나, 캐번디시예요. 파나마병을 일으킨 그 곰팡이 계통에 견디는 품종이었어요.',
          H1,
          '캐번디시',
        ),
        L(
          '이름의 유래는 영국의 대저택 채스워스 하우스예요. 이곳 정원사 조지프 팩스턴이 1830년대에 이 바나나를 길렀어요.',
          CH1,
          '채스워스 하우스',
        ),
        L(
          '팩스턴은 집주인인 데번셔 공작, 윌리엄 캐번디시의 이름을 따서 이 바나나에 이름을 붙였어요.',
          CH2,
        ),
        L(
          '영국 온실에서 귀하게 키우던 바나나가, 백 년 넘게 지나 세계 바나나 시장을 구하게 된 셈이에요.',
          CH1,
        ),
        L(
          '다만 캐번디시는 그로 미셸보다 껍질이 얇아서 쉽게 멍들었어요. 그래서 수확과 포장, 운송 방식까지 통째로 바꿔야 했어요.',
          M4,
        ),
        L(
          '송이째 나르던 바나나를 작게 잘라 상자에 담고, 익히는 과정도 도착한 뒤에 조절하게 됐어요.',
          M1,
          '상자 포장',
        ),
        L(
          '맛도 조금 달라졌어요. 그로 미셸을 기억하는 사람들은, 캐번디시가 향이 더 순하다고 말해요.',
          M2,
        ),
        L(
          '그래도 캐번디시는 빠르게 세계를 덮었어요. 유엔식량농업기구에 따르면 캐번디시는 지금 세계 바나나 생산량의 절반 가까이를 차지해요.',
          PL4,
          '생산량의 절반 가까이',
        ),
        L(
          '특히 수출용 바나나는 대부분 캐번디시예요. 우리가 어느 나라에서 사도 같은 맛이 나는 이유예요.',
          M5,
        ),
        L(
          '그런데 눈치채셨나요? 캐번디시도 그로 미셸처럼, 거대한 밭 전체가 복제품이라는 점은 똑같아요.',
          PL1,
        ),
      ],
    },
    {
      title: '다시 찾아온 위기, TR4',
      lines: [
        L(
          '1990년대부터 아시아에서 새로운 파나마병 곰팡이 계통이 퍼지기 시작했어요. 이름은 열대 4형, 줄여서 TR4예요.',
          FW3,
          'TR4',
        ),
        L(
          'TR4는 캐번디시도 견디지 못해요. 예전 곰팡이를 막아 주던 캐번디시의 장점이, 이 계통 앞에서는 통하지 않는 거예요.',
          FW4,
        ),
        L('TR4는 아시아와 오세아니아, 중동과 아프리카로 조금씩 번졌어요.', FW2),
        L(
          '그리고 2019년, 바나나 수출의 중심지인 중남미에서 처음으로 확인됐어요. 콜롬비아 라과히라 지역의 농장이었어요.',
          M3,
          '2019년 콜롬비아',
        ),
        L(
          '콜롬비아는 국가 비상사태를 선포하고 농장을 격리했지만, 이후 2021년 페루, 2023년 베네수엘라에서도 확인됐어요.',
          PL7,
        ),
        L(
          '세계로 수출되는 바나나의 대부분이 중남미와 필리핀에서 나오기 때문에, 업계가 긴장할 수밖에 없어요.',
          PL4,
        ),
        L('그래서 지금은 병에 강한 새 품종을 찾는 연구가 여러 나라에서 진행 중이에요.', SD1),
        L(
          '호주에서는 야생 바나나에서 찾은 병 저항 유전자 하나를 캐번디시에 넣은 유전자 변형 바나나가 2024년에 식품으로 승인됐어요.',
          H3,
          '2024년 호주 승인',
        ),
        L(
          '다만 개발한 대학은 당장 이 바나나를 재배해 팔 계획은 없다고 밝혔어요. 위기에 대비한 보험에 가까운 거예요.',
          H4,
        ),
        L(
          '결국 해답은 다양성이에요. 세계에는 천 가지가 넘는 바나나 품종이 있다고 알려져 있어요.',
          B2,
        ),
        L(
          '작고 달콤한 바나나, 요리해서 먹는 전분 많은 바나나, 껍질이 붉은 바나나까지, 우리가 모르는 바나나가 훨씬 많아요.',
          M2,
        ),
        L(
          '한 품종에만 기대면 언제든 같은 일이 반복될 수 있다는 것, 그게 그로 미셸이 남긴 교훈이에요.',
          GM,
        ),
        L(
          '오늘 마트에서 바나나를 집으면, 이 한 송이가 한 그루의 복제품이라는 사실과 그 뒤의 백 년 이야기를 떠올려 보세요.',
          M5,
        ),
        L(
          '재밌게 보셨다면 구독해 주세요. 다음에도 우리가 매일 보는 것들 속에 숨은 의외의 이유를 찾아올게요.',
          M3,
        ),
      ],
    },
  ],
  sources: [
    {
      title: 'FAO, Bananas – Commodity in focus',
      url: 'https://www.fao.org/markets-and-trade/commodities-overview/bananas-tropical-fruits/bananas/',
    },
    {
      title: 'APS, Panama Disease: An Old Nemesis Rears Its Ugly Head (Part 1)',
      url: 'https://www.apsnet.org/edcenter/apsnetfeatures/Pages/PanamaDiseasePart1.aspx',
    },
    {
      title: 'JSTOR Daily, The Beloved, Bedeviled Banana',
      url: 'https://daily.jstor.org/the-beloved-bedeviled-banana/',
    },
    {
      title: 'Fusarium wilt TR4 in Latin America – review (PMC9963102)',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9963102',
    },
    {
      title: 'Scientific American, Alarm as Devastating Banana Fungus Reaches the Americas',
      url: 'https://www.scientificamerican.com/article/alarm-as-devastating-banana-fungus-reaches-the-americas/',
    },
    {
      title: 'FSANZ, A1274 Food derived from disease resistant banana line QCAV-4',
      url: 'https://www.foodstandards.gov.au/food-standards-code/applications/a1274-food-derived-from-disease-resistant-banana-line-qcav-4',
    },
    {
      title: 'Chatsworth, The Chatsworth banana',
      url: 'https://chatsworth.org/news-media/news-blogs-press-releases/the-chatsworth-banana',
    },
  ],
};
