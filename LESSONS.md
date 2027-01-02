# LESSONS.md

## [v140-unified-slot-tap] 2027-01-02
- 雙擊特性同時感應單擊與雙擊 -> arena3d.js (_last3dTap) 同 view.js (_lastSlotTap) 雙軌獨立計時，Tap 1 即時呼 openPop() 搶焦點，疊加 >10px 拖拉搶走 Tap 2 / >12px 吞 Tap / 未攔 pointercancel -> 統一交由 V.handleMonSlotTap 單源仲裁（可發動特性時延後 310ms 開 #pop、保留 460ms 雙擊窗），放寬門檻（3D >14px 拖 / >18px 點、2D <12px 拖）並攔 pointercancel，於 tools/validate.mjs 固化 v140 守門。
- 補丁寫碟前中斷（L164 Unexpected code before useAbility）及漏升 sw.js CORE ?v= -> 自製 stripKnown 正則漏寫 this.V.closePop() 與 SFX.play('en')，且 bumpTargets 漏掃 sw.js -> 已讀實碼改用逐字 mustRep1 錨點（禁憑空猜正則剝碼），升版時同步替換 sw.js ?v= 並斷言零殘留舊版號。
