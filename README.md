# CK師｜課堂百寶箱

老師上課和帶班用的小工具：抽籤轉盤、分組、排座位、計時器、計分板、點名收件、值日打掃、考試看板、大字板、英打訓練。

網址：https://ckboy7788.github.io/toolbox/

名單和紀錄只存在使用者自己的瀏覽器，不會上傳。這個儲存庫不放任何學生資料。


## 吹牛

liar.js、liar.css；連線程式 liar-net.js 由專案檔案的 class-tools/src/liar-net.js 用 esbuild 打包（Firebase、QR Code）。骰子不寫進資料庫，開杯後才公開並核對鎖碼。房間文件在 Firestore 的 liar/{房號}。

## 校園切切魚

fish-data.js（魚種、關卡）、fish-art.js（圖，全部用程式畫）、fish.js（遊戲）、fish.css。圖、音樂、程式都是自己做的。

## 棋藝館

五子棋、圍棋、象棋、西洋棋。board-rule.js（規則）、board-ai.js（電腦對手，在背景執行緒跑）、board.js（畫面、連線、積分）、board.css。棋子的圖和電腦對手的程式都是自己做的，沒有用別人的棋力引擎。連線沿用 liar/{房號} 這種房間。每盤的積分會存在 localStorage 的 ck-game-scores，嵌在格物仙境裡時也用 postMessage 送出去。
