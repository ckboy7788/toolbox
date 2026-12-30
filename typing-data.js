'use strict';
/* 英打訓練的內容。短文都是自己寫的，沒有抄網路或出版社的文章；單字和中文意思也是自己整理的。 */
const TY_LESSONS = [
  ['F 和 J', 'fj', '兩手食指先找到 F 和 J 上面的小凸點，這是手的家。'],
  ['D 和 K', 'dk', '中指放在 D 和 K。打完就放回原位。'],
  ['S 和 L', 'sl', '無名指放在 S 和 L，動的時候其他手指不要跟著跑。'],
  ['A 和分號', 'a;', '小指比較沒力，輕輕按就好。'],
  ['G 和 H', 'gh', '食指往中間伸一格，按完回到 F 和 J。'],
  ['E 和 I', 'ei', '中指往上伸一格。'],
  ['R 和 U', 'ru', '食指往上伸一格。'],
  ['T 和 Y', 'ty', '食指往上再往中間伸。'],
  ['W 和 O', 'wo', '無名指往上伸一格。'],
  ['Q 和 P', 'qp', '小指往上伸一格。'],
  ['V 和 M', 'vm', '食指往下彎。'],
  ['B 和 N', 'bn', '食指往下再往中間。B 用左手，N 用右手。'],
  ['C 和逗號', 'c,', '中指往下彎。'],
  ['X 和句號', 'x.', '無名指往下彎。'],
  ['Z 和斜線', 'z/', '小指往下彎。到這裡，26 個字母都學完了。'],
  ['大寫字母', 'Aa', '右手打字母，就用左手小指按 Shift；左手打字母，就用右手小指按 Shift。'],
  ['數字', '1234567890', '手指從原位往上伸兩格，打完記得回家。']
];

/* 最常用的英文字：指法課和測速用 */
const TY_COMMON = `a as ask all fall hall ball call tall small wall half has had hat sad dad glad flag glass grass salad flash dash shall gas lad flask alas
he she the that this these those there their they them then than when where what which who how why with will would we were was want way week well work word world water watch
is it in if into its i me my mine may make made many more most much must
of off on one only or our out over other open often old
at an and any are area again after also always about above able act add age ago air
be been before best better big black blue book both boy bring build but buy by back bad bag bank bed
can car care carry case city class clean clear close cold come cook cool copy cost could country cup cut
day deal dear deep did do does dog done door down draw dream drink drive dry during
each early earth east easy eat eight else end enjoy enough even ever every exam eye
face fact family far farm fast father feel feet few field fill find fine fire first fish five floor fly follow food foot for form four free friend from front full fun
game gave get gift girl give go goal gold good got great green ground group grow guess guide
hand happy hard head hear heart heat help here high hill him his hold home hope horse hot hour house huge
idea inside island job join joy jump just keep key kid kind king know
lake land large last late laugh lead learn leave left leg less let letter life light like line list listen little live long look lose lot love low lucky
map market math maybe mean meet milk mind minute miss money month moon morning mother mountain move movie music
name near need never new news next nice night nine no north nose not note now number
page paper park part pass past pay people phone photo pick picture piece place plan plant play point power pull push put
question quick quiet quite rain ran read ready real really red rest rich ride right river road rock room run
safe said same save saw say school science sea seat second see seem sell send set seven share ship shoe shop short should show side sign simple since sing sit six size skill sky sleep slow smile snow so some song soon sound south space speak special spell spend sport stand star start state stay step still stone stop store story street strong student study such summer sun sure swim
table take talk teach team tell ten test thank thing think third three time tired today together tomorrow too took top touch town trade train travel tree trip true trust try turn two type
under until up us use usual very view visit voice wait walk warm wash wear west wet while white wide wind window winter wise wish without woman wonder write wrong year yellow yes yet you young your zero zoo box fix mix next six tax fox exact expect zone lazy crazy quiz size prize quick quit queen equal`.split(/\s+/);

/* 單字組：英文 中文 */
const TY_SETS = {
  basic: ['生活基礎', `breakfast 早餐
weather 天氣
kitchen 廚房
umbrella 雨傘
vegetable 蔬菜
hospital 醫院
birthday 生日
library 圖書館
bicycle 腳踏車
station 車站
holiday 假日
beautiful 美麗的
dangerous 危險的
different 不同的
important 重要的
favorite 最喜歡的
interesting 有趣的
expensive 昂貴的
delicious 美味的
comfortable 舒服的
remember 記得
practice 練習
understand 了解
decide 決定
borrow 借入
forget 忘記
finish 完成
prepare 準備
believe 相信
protect 保護
machine 機器
language 語言
neighbor 鄰居
restaurant 餐廳
supermarket 超市
afternoon 下午
yesterday 昨天
sometimes 有時候
quickly 快速地
together 一起`],
  school: ['校園生活', `homework 作業
classmate 同學
schedule 時間表
semester 學期
principal 校長
textbook 課本
notebook 筆記本
dictionary 字典
laboratory 實驗室
gymnasium 體育館
playground 操場
cafeteria 自助餐廳
dormitory 宿舍
uniform 制服
assignment 指定作業
presentation 口頭報告
discussion 討論
experiment 實驗
competition 比賽
graduation 畢業
scholarship 獎學金
attendance 出席
absent 缺席的
punctual 準時的
diligent 勤奮的
curious 好奇的
confident 有自信的
nervous 緊張的
review 複習
memorize 背下來
concentrate 專心
participate 參加
cooperate 合作
encourage 鼓勵
apologize 道歉
improve 進步
achieve 達成
submit 繳交
counselor 輔導老師
extracurricular 課外的`],
  gsat: ['高中進階', `abandon 放棄
abundant 豐富的
accompany 陪伴
accurate 準確的
adapt 適應
adequate 足夠的
ambition 抱負
analyze 分析
appreciate 感激
approach 接近
available 可取得的
beneficial 有益的
capacity 容量
circumstance 情況
collapse 倒塌
community 社區
complicated 複雜的
consequence 後果
considerable 相當多的
contribute 貢獻
convenient 方便的
demonstrate 示範
determine 決定
distinguish 區分
efficient 有效率的
eliminate 消除
emphasize 強調
enormous 巨大的
essential 必要的
establish 建立
estimate 估計
eventually 最後
evidence 證據
exaggerate 誇大
expand 擴張
familiar 熟悉的
flexible 有彈性的
frequently 經常
generate 產生
genuine 真正的
identify 辨認
influence 影響
inspire 激勵
maintain 維持
negotiate 協商
obstacle 障礙
opportunity 機會
participate 參與
permanent 永久的
persuade 說服
potential 潛力
precise 精確的
reluctant 不情願的
reputation 名聲
resource 資源
responsible 負責的
significant 重大的
sufficient 充足的
tremendous 巨大的
voluntary 自願的`],
  science: ['科學英文', `velocity 速度
acceleration 加速度
displacement 位移
distance 距離
force 力
mass 質量
weight 重量
gravity 重力
friction 摩擦力
momentum 動量
impulse 衝量
collision 碰撞
energy 能量
kinetic 動能的
potential 位能的
power 功率
pressure 壓力
density 密度
temperature 溫度
equilibrium 平衡
torque 力矩
rotation 轉動
oscillation 振盪
pendulum 單擺
frequency 頻率
wavelength 波長
amplitude 振幅
interference 干涉
diffraction 繞射
reflection 反射
refraction 折射
spectrum 光譜
electron 電子
proton 質子
neutron 中子
nucleus 原子核
charge 電荷
current 電流
voltage 電壓
resistance 電阻
circuit 電路
magnetic 磁的
induction 感應
photon 光子
quantum 量子
radiation 輻射
experiment 實驗
hypothesis 假設
measurement 測量
uncertainty 不確定度
molecule 分子
chemical 化學的
reaction 反應
catalyst 催化劑
solution 溶液
organism 生物
evolution 演化
photosynthesis 光合作用
atmosphere 大氣
telescope 望遠鏡`]
};

/* 短文：等級、標題、中文一句話、內容 */
const TY_TEXTS = [
  ['初級', 'My Morning', '一個高中生的早晨', "I wake up at six every day. I wash my face and put on my uniform. My mother makes hot soup and an egg for me. I eat fast because the bus will not wait. On the bus, I listen to music and look out of the window. The sky is still a little dark. When I get to school, my friends are already there."],
  ['初級', 'A Rainy Day', '下雨天發生的小事', "It rained hard this afternoon. I did not have an umbrella, so I stood under a tree near the school gate. A girl from my class saw me and shared her umbrella with me. We walked to the station and talked about our favorite songs. I got home with wet shoes, but I was happy. Some rainy days are good days."],
  ['初級', 'The Night Market', '和家人逛夜市', "My family likes to go to the night market on Friday. The street is full of lights, music, and good smells. My father always buys fried chicken. My sister wants to play the ring game, but she never wins. I like sweet potato balls best. We eat, walk, and laugh for two hours. Then we go home with full stomachs."],
  ['初級', 'My Old Bike', '一台陪我很久的腳踏車', "My bike is blue and very old. It was my brother's bike before he went to college. The bell does not work, and the seat is too low. Still, I ride it to school every day. It takes me past the river and the rice fields. My friends say I need a new one. I tell them that this bike knows the way."],
  ['中級', 'Why the Sky Is Blue', '天空為什麼是藍的', "Sunlight looks white, but it is made of many colors. When light enters the air, it hits tiny molecules of gas. These molecules scatter blue light much more strongly than red light, so blue light reaches our eyes from every direction. At sunset, light travels through more air before it reaches us. Most of the blue has been scattered away, and the sky turns orange and red."],
  ['中級', 'A Hammer and a Feather', '月球上的自由落體實驗', "In 1971, an astronaut stood on the Moon with a hammer in one hand and a feather in the other. He dropped them at the same time. On Earth, the feather would float down slowly because of the air. The Moon has almost no air, so both objects hit the ground together. The test took only a second or so, but it showed that gravity treats heavy and light things the same way."],
  ['中級', 'Counting the Thunder', '用打雷算距離', "Light is so fast that you see lightning almost at once. Sound is much slower. It travels about 340 meters in one second. This gives you a simple way to guess how far away a storm is. When you see a flash, start counting. If the thunder comes after three seconds, the lightning was about one kilometer away. If the time gets shorter, the storm is coming closer, and you should go inside."],
  ['中級', 'Sleep and Memory', '睡覺也是在複習', "Many students stay up late before a test. They think that one more hour of study is worth more than one more hour of sleep. However, the brain does important work at night. While we sleep, it sorts what we learned during the day and makes some memories stronger. If you are tired, it is also harder to focus. A short review and a good night of sleep may be the best plan."],
  ['中級', 'A Cup of Bubble Tea', '一杯珍珠奶茶的故事', "Bubble tea began in Taiwan in the 1980s, and now you can find it in cities around the world. The idea is simple: cold milk tea, ice, and chewy balls made from tapioca. People enjoy it because it is both a drink and a snack. You can choose how much sugar and ice you want. For many Taiwanese students living abroad, one cup of it tastes like home."],
  ['進階', 'The Pendulum Clock', '單擺怎麼變成時鐘', "A pendulum has a useful habit: as long as its swings are small, each swing takes nearly the same amount of time. Galileo noticed this pattern, but it was the Dutch scientist Christiaan Huygens who built a working pendulum clock in 1656. Earlier clocks could lose many minutes in a single day; his new design reduced the error to less than a minute. Better clocks changed daily life, and they also allowed scientists to measure the world with greater care."],
  ['進階', 'Learning from Mistakes', '錯題的價值', "Nobody enjoys getting an answer wrong, yet mistakes are often better teachers than success. A correct answer may come from luck, but an error points directly to something you have not understood. The key is what you do next. Instead of simply copying the solution, ask yourself where your thinking went off the road. Was it a careless step, a missing idea, or a question you misread? Once you can explain the mistake in your own words, you are unlikely to repeat it."],
  ['進階', 'A Message in Starlight', '看星星就是看過去', "When you look at the night sky, you are looking into the past. Light travels at about 300,000 kilometers per second, but the distances between stars are so great that the journey still takes years. The light from Sirius, the brightest star at night, left it more than eight years ago. Other stars are hundreds or even thousands of light-years away. By studying this ancient light, astronomers can learn what stars are made of, how fast they move, and how the universe has changed."]
];
