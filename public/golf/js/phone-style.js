// Phone styles, injected once by phone-view.js. Every class starts with ph- so nothing leaks into the HUD.
export const PHONE_CSS = `
.ph-root { position: fixed; inset: 0; z-index: 24; pointer-events: none; font: 14px/1.3 -apple-system, BlinkMacSystemFont, Inter, "Segoe UI", Helvetica, Arial, sans-serif; color: #f5f6f8; }
.ph-holder { position: absolute; right: calc(26px + var(--safe-r, 0px)); bottom: calc(18px + var(--safe-b, 0px)); width: 300px; height: 640px; transform-origin: 100% 100%; }
.ph-device { position: absolute; inset: 0; border-radius: 50px; padding: 11px; pointer-events: auto;
  background: linear-gradient(140deg, #9aa0a6 0%, #3d4247 18%, #6e747a 42%, #2c3034 68%, #8b9196 100%);
  box-shadow: inset 0 0 0 1.5px #c9ced3a0, inset 0 0 0 3px #1b1d20, 0 30px 60px -12px #000c, 0 12px 26px #0008;
  transform: translate(8%, 118%) rotate(9deg) scale(.94); transition: transform .42s cubic-bezier(.18,.86,.24,1), opacity .3s; opacity: 0; will-change: transform; }
.ph-root.ph-open .ph-device { transform: none; opacity: 1; }
.ph-root.ph-camera-full .ph-device { transform: translate(0, 62%) scale(.9); }
.ph-device::before, .ph-device::after { content: ""; position: absolute; width: 3px; border-radius: 2px; background: linear-gradient(90deg, #555a60, #a5abb1, #4a4f54); }
.ph-device::before { left: -3px; top: 118px; height: 52px; box-shadow: 0 66px 0 0 #7d838a; }
.ph-device::after { right: -3px; top: 160px; height: 84px; }
.ph-screen { position: relative; width: 100%; height: 100%; border-radius: 40px; overflow: hidden; background: #000; box-shadow: 0 0 0 2px #050506; isolation: isolate; }
.ph-wall { position: absolute; inset: 0; z-index: -1; transition: filter .6s;
  background: radial-gradient(120% 60% at 20% 110%, #2d6d73 0%, #123a46 38%, transparent 62%),
    radial-gradient(90% 55% at 90% 95%, #b9653d 0%, #6a3a3a 35%, transparent 60%),
    linear-gradient(180deg, #172b4d 0%, #3f4f86 36%, #c27b6a 66%, #e6a86c 78%, #23394a 100%); }
.ph-wall::after { content: ""; position: absolute; left: -10%; right: -10%; bottom: 0; height: 34%;
  background: radial-gradient(60% 120% at 25% 100%, #0d2329 0 60%, transparent 61%), radial-gradient(70% 110% at 80% 100%, #10262c 0 58%, transparent 59%); }
.ph-wall[data-wall="prairie"] { background: linear-gradient(180deg, #6fb2e8 0%, #a9d3ef 46%, #e9e1b5 64%, #b7a24f 70%, #6e7a35 100%); }
.ph-wall[data-wall="graphite"] { background: radial-gradient(80% 60% at 70% 20%, #4b5563, transparent 70%), linear-gradient(160deg, #1f2329, #0b0c0f); }
.ph-wall[data-wall="graphite"]::after, .ph-wall[data-wall="prairie"]::after { display: none; }
.ph-dim .ph-wall { filter: brightness(.7) saturate(.9); }
.ph-island { position: absolute; z-index: 30; top: 10px; left: 50%; width: 92px; height: 26px; margin-left: -46px; border-radius: 15px; background: #000;
  transition: width .35s cubic-bezier(.2,.9,.3,1.2), margin-left .35s cubic-bezier(.2,.9,.3,1.2), height .35s; display: flex; align-items: center; justify-content: space-between; padding: 0 9px; box-sizing: border-box; }
.ph-island::after { content: ""; width: 9px; height: 9px; border-radius: 50%; margin-left: auto; background: radial-gradient(circle at 35% 35%, #2b3a55 0 25%, #0b0e14 60%); }
.ph-island.ph-live { width: 124px; margin-left: -62px; cursor: pointer; }
.ph-island .ph-live-text { font-size: 11px; font-weight: 600; color: #7ef59a; white-space: nowrap; overflow: hidden; }
.ph-status { position: absolute; z-index: 20; top: 0; left: 0; right: 0; height: 46px; display: flex; align-items: center; justify-content: space-between; padding: 6px 26px 0 32px; box-sizing: border-box; font-weight: 600; font-size: 14.5px; letter-spacing: -.01em; pointer-events: none; text-shadow: 0 0 6px #0004; }
.ph-status.ph-ink { color: #111; text-shadow: none; }
.ph-status-right { display: flex; align-items: center; gap: 5px; font-size: 11.5px; }
.ph-bars { display: inline-flex; align-items: flex-end; gap: 1.5px; height: 11px; }
.ph-bars i { width: 3px; border-radius: 1px; background: currentColor; opacity: .3; }
.ph-bars i:nth-child(1) { height: 4px; } .ph-bars i:nth-child(2) { height: 6px; } .ph-bars i:nth-child(3) { height: 8.5px; } .ph-bars i:nth-child(4) { height: 11px; }
.ph-bars i.on { opacity: 1; }
.ph-batt { position: relative; width: 24px; height: 11.5px; border-radius: 3.5px; border: 1.2px solid currentColor; opacity: .95; box-sizing: border-box; padding: 1.2px; }
.ph-batt::after { content: ""; position: absolute; right: -3.4px; top: 3px; width: 1.6px; height: 3.6px; border-radius: 0 1px 1px 0; background: currentColor; opacity: .5; }
.ph-batt b { display: block; height: 100%; border-radius: 1.5px; background: currentColor; }
.ph-batt.ph-low b { background: #ff453a; }
.ph-batt.ph-charge b { background: #34c759; }
.ph-batt-pc { display: none; }
.ph-view { position: absolute; inset: 0; overflow: hidden; }
.ph-page { position: absolute; inset: 0; display: flex; flex-direction: column; animation: ph-in .26s cubic-bezier(.2,.8,.2,1); }
.ph-page.ph-back { animation: ph-back .22s cubic-bezier(.2,.8,.2,1); }
@keyframes ph-in { from { opacity: 0; transform: scale(.9); } to { opacity: 1; transform: none; } }
@keyframes ph-back { from { opacity: 0; transform: translateX(-14%); } to { opacity: 1; transform: none; } }
.ph-homebar { position: absolute; z-index: 25; bottom: 7px; left: 50%; width: 112px; height: 5px; margin-left: -56px; border-radius: 3px; background: #fffd; border: 0; padding: 0; cursor: pointer; box-shadow: 0 0 4px #0005; }
.ph-light .ph-homebar { background: #111c; }
.ph-home { padding: 52px 16px 0; color: #fff; }
.ph-widget { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 2px 8px; margin: 4px 4px 16px; padding: 12px 14px; border-radius: 22px; background: #ffffff24; backdrop-filter: blur(14px) saturate(1.4); -webkit-backdrop-filter: blur(14px) saturate(1.4); box-shadow: inset 0 0 0 .5px #fff3; }
.ph-widget .ph-w-time { font-size: 40px; font-weight: 300; letter-spacing: -.03em; line-height: 1; }
.ph-widget .ph-w-time small { font-size: 14px; font-weight: 600; margin-left: 4px; letter-spacing: 0; }
.ph-widget .ph-w-date { font-size: 12px; font-weight: 600; opacity: .85; grid-column: 1; }
.ph-widget .ph-w-wx { grid-row: 1 / span 2; grid-column: 2; text-align: right; font-size: 12px; font-weight: 600; }
.ph-widget .ph-w-wx strong { display: block; font-size: 26px; font-weight: 400; }
.ph-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 8px; padding: 0 2px; }
.ph-app { display: flex; flex-direction: column; align-items: center; gap: 5px; background: none; border: 0; padding: 0; color: #fff; font: 500 10.5px/1.1 inherit; cursor: pointer; text-shadow: 0 1px 2px #0007; position: relative; }
.ph-icon { position: relative; width: 56px; height: 56px; border-radius: 14px; display: grid; place-items: center; box-shadow: 0 2px 6px #0005, inset 0 .5px 0 #fff6; transition: transform .12s, filter .12s; }
.ph-icon svg { width: 32px; height: 32px; }
.ph-app:active .ph-icon, .ph-app.ph-press .ph-icon { transform: scale(.9); filter: brightness(.85); }
.ph-badge { position: absolute; top: -5px; right: -5px; min-width: 19px; height: 19px; padding: 0 5px; box-sizing: border-box; border-radius: 10px; background: #ff3b30; color: #fff; font: 700 11.5px/19px inherit; text-align: center; box-shadow: 0 1px 3px #0006; text-shadow: none; }
.ph-dots { display: flex; justify-content: center; gap: 7px; margin: 18px 0 0; }
.ph-dots i { width: 7px; height: 7px; border-radius: 50%; background: #fff6; } .ph-dots i:first-child { background: #fff; }
.ph-dock { position: absolute; left: 10px; right: 10px; bottom: 20px; height: 88px; border-radius: 32px; display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; padding: 0 8px; background: #ffffff2e; backdrop-filter: blur(18px) saturate(1.5); -webkit-backdrop-filter: blur(18px) saturate(1.5); box-shadow: inset 0 0 0 .5px #fff3; }
.ph-dock .ph-app > span:not(.ph-icon) { display: none; }
.ph-focus { outline: 2.5px solid #ffd27a !important; outline-offset: 3px; border-radius: 12px; }
.ph-app.ph-focus { outline: none !important; }
.ph-app.ph-focus .ph-icon { box-shadow: 0 0 0 3px #ffd27a, 0 2px 10px #000a; transform: scale(1.06); }
.ph-banner { position: absolute; z-index: 28; top: 50px; left: 9px; right: 9px; display: grid; grid-template-columns: 34px 1fr; gap: 1px 9px; align-items: center; padding: 10px 12px; border-radius: 20px;
  background: #f4f4f6ee; color: #111; box-shadow: 0 8px 24px #0006; backdrop-filter: blur(16px); transform: translateY(calc(-100% - 64px)); visibility: hidden; transition: transform .38s cubic-bezier(.2,.9,.3,1.15), visibility 0s linear .38s; cursor: pointer; border: 0; text-align: left; font: inherit; }
.ph-banner.ph-show { transform: none; visibility: visible; transition: transform .38s cubic-bezier(.2,.9,.3,1.15), visibility 0s; }
.ph-banner .ph-icon { width: 34px; height: 34px; border-radius: 9px; grid-row: 1 / span 2; box-shadow: none; }
.ph-banner .ph-icon svg { width: 21px; height: 21px; }
.ph-banner strong { font-size: 13px; display: flex; justify-content: space-between; } .ph-banner strong small { font-weight: 400; color: #666; }
.ph-banner span { font-size: 12.5px; color: #333; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
/* Standard app chrome */
.ph-appbar { flex: none; padding: 50px 14px 8px; display: flex; align-items: center; gap: 6px; background: #f7f7f9f0; color: #111; border-bottom: .5px solid #0002; }
.ph-appbar h2 { margin: 0; flex: 1; font-size: 17px; font-weight: 700; text-align: center; padding-right: 54px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ph-appbar.ph-large h2 { font-size: 26px; text-align: left; padding: 0; letter-spacing: -.02em; }
.ph-backbtn { border: 0; background: none; color: #0a7cff; font: 500 15px inherit; padding: 4px 2px; cursor: pointer; display: flex; align-items: center; gap: 2px; min-width: 54px; }
.ph-backbtn::before { content: ""; width: 9px; height: 9px; border: solid currentColor; border-width: 0 0 2.4px 2.4px; transform: rotate(45deg); margin-right: 2px; }
.ph-body { flex: 1; overflow-y: auto; overflow-x: hidden; background: #f2f2f7; color: #111; scrollbar-width: none; padding-bottom: 26px; overscroll-behavior: contain; }
.ph-body::-webkit-scrollbar { display: none; }
.ph-dark .ph-appbar { background: #1c1c1ef2; color: #fff; border-color: #fff1; }
.ph-dark .ph-body { background: #000; color: #fff; }
.ph-section { margin: 14px 12px 0; border-radius: 12px; background: #fff; overflow: hidden; }
.ph-dark .ph-section { background: #1c1c1e; }
.ph-label { margin: 16px 26px 4px; font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; color: #6d6d72; }
.ph-row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px 14px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; border-bottom: .5px solid #0001; box-sizing: border-box; min-height: 44px; }
.ph-dark .ph-row { border-color: #fff1; }
.ph-row:last-child { border-bottom: 0; }
.ph-row .ph-grow { flex: 1; min-width: 0; }
.ph-row .ph-grow strong { display: block; font-size: 14.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ph-row .ph-grow small { display: block; font-size: 12px; color: #8a8a8e; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ph-row .ph-chev { width: 7px; height: 7px; border: solid #c4c4c7; border-width: 2px 2px 0 0; transform: rotate(45deg); flex: none; }
.ph-row .ph-meta { font-size: 12.5px; color: #8a8a8e; flex: none; }
.ph-avatar { width: 38px; height: 38px; border-radius: 50%; flex: none; display: grid; place-items: center; font: 600 15px inherit; color: #fff; background: linear-gradient(#a3a8b4, #7c8290); }
.ph-pill { display: inline-block; padding: 9px 16px; border-radius: 999px; border: 0; background: #0a7cff; color: #fff; font: 600 14px inherit; cursor: pointer; }
.ph-pill.ph-wide { display: block; width: calc(100% - 24px); margin: 14px 12px 0; padding: 13px; font-size: 15px; border-radius: 13px; }
.ph-pill.ph-quiet { background: #e5e5ea; color: #0a7cff; }
.ph-pill.ph-red { background: #ff3b30; }
.ph-pill.ph-green { background: #34c759; }
.ph-pill:disabled { opacity: .45; cursor: default; }
.ph-note { margin: 10px 18px; font-size: 12.5px; color: #6d6d72; }
.ph-toggle { width: 46px; height: 28px; border-radius: 14px; background: #e5e5ea; position: relative; flex: none; transition: background .2s; }
.ph-toggle::after { content: ""; position: absolute; top: 2px; left: 2px; width: 24px; height: 24px; border-radius: 50%; background: #fff; box-shadow: 0 2px 4px #0003; transition: left .2s; }
.ph-toggle.ph-on { background: #34c759; } .ph-toggle.ph-on::after { left: 20px; }
/* Text boxes (stock search, amounts, a private key) */
.ph-field { display: block; width: calc(100% - 24px); box-sizing: border-box; margin: 12px 12px 0; border: 1px solid #c7c7cc; border-radius: 12px; padding: 10px 12px; font: 15px inherit; background: #fff; color: #111; pointer-events: auto; }
.ph-dark .ph-field { background: #1c1c1e; color: #fff; border-color: #3a3a3c; }
.ph-keybox { margin: 12px 12px 0; padding: 14px 10px; border-radius: 12px; background: #fff; text-align: center; font: 700 19px/1.2 ui-monospace, "SF Mono", Menlo, Consolas, monospace; letter-spacing: .04em; user-select: all; -webkit-user-select: all; }
.ph-dark .ph-keybox { background: #1c1c1e; }
/* Stocks */
.st-head { padding: 12px 18px 2px; }
.st-name { margin: 0; font-size: 13px; color: #6d6d72; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-total { font-size: 30px; font-weight: 700; letter-spacing: -.02em; }
.st-change { font-size: 12.5px; color: #6d6d72; white-space: pre-line; }
.st-row .st-spark { width: 56px; height: 26px; flex: none; }
.st-row .st-price { width: 78px; flex: none; text-align: right; display: flex; flex-direction: column; font-size: 14px; }
.st-row .st-price small { font-size: 12px; }
.st-svg { display: block; width: 100%; height: 100%; }
.st-graph { height: 120px; margin: 10px 12px 0; }
.st-tabs { display: flex; gap: 4px; margin: 8px 12px 0; }
.st-tabs button, .st-chip { flex: 1; border: 0; border-radius: 9px; padding: 7px 0; background: #e5e5ea; color: #111; font: 600 12.5px inherit; cursor: pointer; }
.ph-dark .st-tabs button, .ph-dark .st-chip { background: #2c2c2e; color: #fff; }
.st-tabs button[aria-pressed="true"], .st-chip[aria-pressed="true"] { background: #111; color: #fff; }
.ph-dark .st-tabs button[aria-pressed="true"], .ph-dark .st-chip[aria-pressed="true"] { background: #fff; color: #111; }
.st-hold { margin: 12px 12px 0; padding: 10px 12px; border-radius: 12px; background: #fff; font-size: 13px; white-space: pre-line; }
.ph-dark .st-hold { background: #1c1c1e; }
.st-chips { display: flex; gap: 5px; margin: 0 12px; }
.st-trade { display: flex; gap: 8px; margin: 12px 12px 0; }
.st-trade .ph-pill { flex: 1; padding: 12px; font-size: 15px; border-radius: 13px; }
.st-buy { background: #1fae5b; } .st-sell { background: #e0483d; }
.st-status { min-height: 16px; }
/* Messages */
.ph-thread { display: flex; flex-direction: column; gap: 6px; padding: 12px 10px 18px; }
.ph-bubble { max-width: 78%; padding: 8px 12px; border-radius: 18px; background: #e9e9eb; color: #111; font-size: 14px; line-height: 1.32; align-self: flex-start; border-bottom-left-radius: 5px; white-space: pre-line; }
.ph-bubble.ph-mine { align-self: flex-end; background: #0a7cff; color: #fff; border-bottom-left-radius: 18px; border-bottom-right-radius: 5px; }
.ph-bubble .ph-pill { margin-top: 8px; padding: 7px 14px; font-size: 13px; }
.ph-stamp { align-self: center; font-size: 11px; color: #8a8a8e; margin: 6px 0 2px; }
/* Calls */
.ph-call { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 74px 18px 30px; color: #fff; background: linear-gradient(180deg, #3a4a5c, #151b24 60%, #0b0e13); text-align: center; }
.ph-call .ph-avatar { width: 86px; height: 86px; font-size: 34px; margin-bottom: 12px; }
.ph-call h3 { margin: 0; font-size: 26px; font-weight: 500; }
.ph-call p { margin: 4px 0 0; color: #ffffffb0; font-size: 14px; }
.ph-call .ph-lines { margin: 16px 0 0; display: flex; flex-direction: column; gap: 6px; width: 100%; }
.ph-call .ph-said { font-size: 13.5px; color: #e9eef5; background: #ffffff14; border-radius: 12px; padding: 8px 10px; text-align: left; }
.ph-call .ph-choices { display: flex; flex-direction: column; gap: 8px; width: 100%; margin-top: 12px; }
.ph-call .ph-choices button { border: 0; border-radius: 13px; padding: 11px 12px; font: 600 14px inherit; background: #ffffff26; color: #fff; cursor: pointer; text-align: left; display: flex; justify-content: space-between; }
.ph-call .ph-keys { margin-top: auto; display: grid; grid-template-columns: repeat(3, 64px); gap: 14px 22px; }
.ph-roundbtn { width: 64px; height: 64px; border-radius: 50%; border: 0; display: grid; place-items: center; background: #ffffff2b; color: #fff; font: 400 26px inherit; cursor: pointer; }
.ph-roundbtn small { display: block; font-size: 8.5px; letter-spacing: .14em; font-weight: 700; margin-top: -6px; }
.ph-roundbtn.ph-end { background: #ff3b30; } .ph-roundbtn.ph-answer { background: #34c759; }
.ph-roundbtn svg { width: 28px; height: 28px; }
.ph-callbar { margin-top: auto; display: flex; gap: 46px; padding-top: 14px; }
.ph-dial { font-size: 30px; min-height: 40px; letter-spacing: .04em; margin: 4px 0 14px; color: #fff; }
/* Browser */
.ph-browser { flex: 1; display: flex; flex-direction: column; background: #fff; color: #111; }
.ph-urlbar { flex: none; padding: 48px 10px 6px; background: #f7f7f9; border-bottom: .5px solid #0002; }
.ph-url { display: flex; align-items: center; justify-content: center; gap: 5px; height: 34px; border-radius: 11px; background: #e3e3e8; font-size: 13.5px; color: #222; }
.ph-url .ph-lock { width: 9px; height: 7px; border-radius: 1.5px; background: #555; position: relative; margin-top: 3px; }
.ph-url .ph-lock::before { content: ""; position: absolute; left: 1.5px; top: -5px; width: 4px; height: 5px; border: 1.4px solid #555; border-bottom: 0; border-radius: 3px 3px 0 0; }
.ph-progress { height: 2px; background: #0a7cff; width: 0; transition: width .5s; margin: 4px -10px -6px; }
.ph-site { flex: 1; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; overscroll-behavior: contain; }
.ph-site::-webkit-scrollbar { display: none; }
.ph-toolbar { flex: none; height: 46px; padding-bottom: 16px; display: flex; justify-content: space-around; align-items: center; background: #f7f7f9; border-top: .5px solid #0002; }
.ph-toolbar button { border: 0; background: none; color: #0a7cff; font: 600 13px inherit; cursor: pointer; padding: 6px 10px; }
.ph-toolbar button:disabled { color: #b8b8bd; }
.ph-photo { display: block; width: 100%; height: auto; background: linear-gradient(#d6dbe0, #aab3bb); }
/* Grand River Autos */
.gra { background: #0f1113; color: #eee; min-height: 100%; }
.gra-head { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; background: linear-gradient(90deg, #121417, #1d2126); border-bottom: 2px solid #e8742b; }
.gra-logo { font: 800 italic 17px/1 "Avenir Next Condensed", "Arial Narrow", sans-serif; letter-spacing: .02em; text-transform: uppercase; }
.gra-logo span { color: #e8742b; }
.gra-head small { font-size: 10px; color: #aaa; text-transform: uppercase; letter-spacing: .12em; white-space: nowrap; margin-left: 10px; text-align: right; }
.gra-hero { position: relative; padding: 18px 14px 14px; background: radial-gradient(120% 90% at 80% 0%, #3b2a1f, #121416 70%); }
.gra-hero h3 { margin: 0; font: 800 italic 23px/1.05 "Avenir Next Condensed", "Arial Narrow", sans-serif; text-transform: uppercase; }
.gra-hero p { margin: 6px 0 0; font-size: 12px; color: #bbb; }
.gra-tabs { display: flex; gap: 6px; overflow-x: auto; padding: 10px 12px; position: sticky; top: 0; background: #0f1113f2; z-index: 2; scrollbar-width: none; }
.gra-tabs::-webkit-scrollbar { display: none; }
.gra-tabs button { flex: none; border: 1px solid #343a40; background: #181b1f; color: #ddd; border-radius: 999px; padding: 6px 12px; font: 600 12px inherit; cursor: pointer; }
.gra-tabs button[aria-pressed="true"] { background: #e8742b; border-color: #e8742b; color: #111; }
.gra-card { display: block; width: calc(100% - 20px); margin: 10px; padding: 0 0 10px; border: 0; border-radius: 12px; background: #1a1d21; color: #eee; text-align: left; font: inherit; cursor: pointer; overflow: hidden; box-shadow: 0 2px 10px #0007; }
.gra-card canvas { display: block; width: 100%; height: auto; background: radial-gradient(#3a3f44, #101214); }
.gra-card .gra-line { display: flex; justify-content: space-between; align-items: baseline; padding: 8px 12px 0; }
.gra-card strong { font-size: 15.5px; } .gra-card .gra-price { color: #f39a52; font-weight: 700; font-size: 15px; }
.gra-card small { display: block; padding: 2px 12px 0; color: #9aa0a6; font-size: 11.5px; }
.gra-detail { padding: 0 0 16px; }
.gra-detail h3 { margin: 12px 14px 0; font-size: 21px; }
.gra-detail .gra-sub { margin: 2px 14px 0; font-size: 12px; color: #9aa0a6; }
.gra-angles { display: flex; gap: 6px; padding: 8px 12px 0; }
.gra-angles button { flex: 1; border: 1px solid #343a40; background: #181b1f; color: #ddd; border-radius: 8px; padding: 6px; font: 600 11.5px inherit; cursor: pointer; }
.gra-angles button[aria-pressed="true"] { border-color: #e8742b; color: #f39a52; }
.gra-specs { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; margin: 12px; border-radius: 10px; overflow: hidden; background: #2a2e33; }
.gra-specs div { background: #17191c; padding: 7px 10px; } .gra-specs dt { font-size: 10.5px; color: #8f969d; text-transform: uppercase; letter-spacing: .06em; } .gra-specs dd { margin: 1px 0 0; font-weight: 700; font-size: 14px; }
.gra-h { margin: 14px 14px 6px; font-size: 11px; text-transform: uppercase; letter-spacing: .1em; color: #9aa0a6; }
.gra-swatches { display: flex; flex-wrap: wrap; gap: 10px; padding: 0 14px; }
.gra-swatch { width: 34px; height: 34px; border-radius: 50%; border: 2px solid #ffffff33; cursor: pointer; padding: 0; box-shadow: inset 0 -6px 10px #0005, inset 0 5px 8px #fff4; }
.gra-swatch[aria-pressed="true"] { border-color: #f39a52; box-shadow: 0 0 0 2px #0f1113, 0 0 0 4px #f39a52, inset 0 -6px 10px #0005, inset 0 5px 8px #fff4; }
.gra-opt { display: flex; align-items: center; gap: 10px; width: calc(100% - 24px); margin: 6px 12px 0; padding: 10px 12px; border: 1px solid #2c3136; border-radius: 10px; background: #16181b; color: #eee; font: inherit; text-align: left; cursor: pointer; }
.gra-opt[aria-pressed="true"] { border-color: #e8742b; background: #2a1d14; }
.gra-opt .gra-check { width: 18px; height: 18px; border-radius: 5px; border: 2px solid #5b6168; flex: none; }
.gra-opt[aria-pressed="true"] .gra-check { background: #e8742b; border-color: #e8742b; box-shadow: inset 0 0 0 3px #2a1d14; }
.gra-opt span { flex: 1; } .gra-opt small { display: block; color: #8f969d; font-size: 11px; } .gra-opt b { color: #f39a52; font-size: 13px; }
.gra-total { margin: 14px 12px 0; padding: 10px 12px; border-radius: 10px; background: #17191c; font-size: 12.5px; }
.gra-total div { display: flex; justify-content: space-between; padding: 2px 0; color: #bbb; }
.gra-total div:last-child { color: #fff; font-weight: 800; font-size: 16px; border-top: 1px solid #2a2e33; margin-top: 4px; padding-top: 6px; }
.gra-buy { display: block; width: calc(100% - 24px); margin: 12px; padding: 13px; border: 0; border-radius: 10px; background: linear-gradient(#f28a3d, #d8611d); color: #111; font: 800 15px inherit; text-transform: uppercase; letter-spacing: .04em; cursor: pointer; }
.gra-buy:disabled { background: #3a3f44; color: #888; }
.gra-msg { margin: 8px 14px 0; font-size: 12.5px; color: #f39a52; }
.gra-garage { display: flex; align-items: center; gap: 10px; width: calc(100% - 24px); margin: 8px 12px 0; padding: 12px; border: 1px solid #2c3136; border-radius: 10px; background: #16181b; color: #eee; font: inherit; text-align: left; cursor: pointer; }
.gra-garage[aria-pressed="true"] { border-color: #e8742b; } .gra-garage:disabled { opacity: .45; cursor: default; }
.gra-garage span { flex: 1; } .gra-garage small { display: block; color: #8f969d; font-size: 11.5px; }
.gra-receipt { margin: 16px 12px; padding: 16px 14px; border-radius: 12px; background: #f6f3ec; color: #1b1b1b; font-size: 12.5px; }
.gra-receipt h4 { margin: 0 0 8px; font-size: 16px; } .gra-receipt div { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px dashed #c9c2b4; }
/* Hearthline Realty */
.hl { background: #fbfaf7; color: #1d2a28; min-height: 100%; }
.hl-head { padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; background: #fff; border-bottom: 1px solid #e6e1d8; }
.hl-logo { font: 600 18px/1 Georgia, "Times New Roman", serif; color: #1f5f56; } .hl-logo span { color: #c98b3e; }
.hl-search { margin: 12px; padding: 10px 12px; border-radius: 10px; background: #fff; border: 1px solid #e0dacd; color: #6b716c; font-size: 13px; }
.hl-card { display: block; width: calc(100% - 24px); margin: 0 12px 14px; padding: 0; border: 0; border-radius: 12px; background: #fff; color: inherit; text-align: left; font: inherit; overflow: hidden; cursor: pointer; box-shadow: 0 1px 6px #1f2a2622; }
.hl-card canvas { display: block; width: 100%; height: auto; background: linear-gradient(#bcd3e6, #8fae7c); }
.hl-card .hl-price { padding: 8px 12px 0; font-size: 18px; font-weight: 800; color: #1d2a28; }
.hl-card .hl-facts { padding: 1px 12px 0; font-size: 12.5px; color: #333; }
.hl-card small { display: block; padding: 2px 12px 10px; font-size: 11.5px; color: #6b716c; }
.hl-tag { position: absolute; margin: 8px; padding: 3px 8px; border-radius: 6px; background: #1f5f56; color: #fff; font: 700 10.5px inherit; text-transform: uppercase; letter-spacing: .06em; }
.hl-owned { background: #c98b3e; }
.hl-detail h3 { margin: 10px 14px 0; font-size: 21px; } .hl-detail .hl-addr { margin: 2px 14px 0; font-size: 12.5px; color: #6b716c; }
.hl-facts-grid { display: grid; grid-template-columns: repeat(4, 1fr); margin: 12px; border-radius: 10px; background: #fff; border: 1px solid #e6e1d8; text-align: center; }
.hl-facts-grid div { padding: 8px 2px; } .hl-facts-grid b { display: block; font-size: 16px; } .hl-facts-grid small { font-size: 10.5px; color: #6b716c; }
.hl-plan { display: block; margin: 0 12px; width: calc(100% - 24px); height: auto; border-radius: 10px; border: 1px solid #e6e1d8; background: #f2efe6; }
.hl-buy { display: block; width: calc(100% - 24px); margin: 12px; padding: 13px; border: 0; border-radius: 10px; background: #1f5f56; color: #fff; font: 700 15px inherit; cursor: pointer; }
.hl-buy:disabled { background: #b9bdb8; }
.hl-buy.hl-sell { margin-top: 0; background: #fff; color: #b3261e; box-shadow: inset 0 0 0 1.5px #b3261e; }
.hl-buy.hl-sell[data-sure="1"] { background: #b3261e; color: #fff; }
.hl-buy.hl-sell:disabled { background: #eee; color: #999; box-shadow: none; }
/* Bluestem Savings */
.bs { background: #eef1f6; color: #16213d; min-height: 100%; }
.bs-head { padding: 14px; background: linear-gradient(135deg, #17223f, #2d4277); color: #fff; }
.bs-logo { font: 700 16px/1 Georgia, serif; letter-spacing: .02em; } .bs-logo span { color: #8fc1ff; }
.bs-card { margin: 14px 0 4px; padding: 14px; border-radius: 14px; background: linear-gradient(135deg, #4b6cb7, #182848); box-shadow: 0 8px 18px #0004; }
.bs-card small { font-size: 11px; opacity: .8; text-transform: uppercase; letter-spacing: .08em; }
.bs-card strong { display: block; font-size: 30px; font-weight: 700; margin: 4px 0; letter-spacing: -.01em; }
.bs-card span { font: 600 12px/1 ui-monospace, Menlo, monospace; opacity: .85; letter-spacing: .1em; }
.bs-tx { display: flex; justify-content: space-between; gap: 8px; padding: 10px 14px; background: #fff; border-bottom: 1px solid #e3e7ef; font-size: 13px; }
.bs-tx small { display: block; color: #6c7790; font-size: 11px; } .bs-tx b { white-space: nowrap; } .bs-tx b.bs-in { color: #18874a; }
.fd { padding: 18px 14px; background: #fff; min-height: 100%; }
.fd-logo { text-align: center; font: 700 30px/1 Georgia, serif; letter-spacing: -.02em; color: #2b6cb0; margin: 18px 0 14px; } .fd-logo span { color: #e8742b; }
.fd-box { padding: 11px 14px; border-radius: 22px; border: 1px solid #d5d9df; color: #777; font-size: 13.5px; box-shadow: 0 1px 4px #0001; }
.fd-tiles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin: 22px 4px; }
.fd-tiles button { border: 0; background: none; cursor: pointer; font: 500 11px inherit; color: #333; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.fd-tiles button i { width: 54px; height: 54px; border-radius: 14px; display: grid; place-items: center; font: 800 20px Georgia, serif; color: #fff; font-style: normal; box-shadow: 0 2px 6px #0002; }
.fd-news { border-top: 1px solid #eee; padding-top: 10px; } .fd-news h4 { margin: 0 0 6px; font: 700 13px Georgia, serif; } .fd-news p { margin: 0 0 10px; font-size: 12.5px; color: #333; }
/* Camera */
.ph-cam { flex: 1; display: flex; flex-direction: column; background: transparent; color: #fff; }
.ph-cam-top { flex: none; height: 92px; background: #000c; }
.ph-cam-view { flex: 1; position: relative; box-shadow: inset 0 0 0 1px #fff2; }
.ph-cam-view::before, .ph-cam-view::after { content: ""; position: absolute; inset: 33.3% 0; border-top: 1px solid #fff3; border-bottom: 1px solid #fff3; }
.ph-cam-view::after { inset: 0 33.3%; border: 0; border-left: 1px solid #fff3; border-right: 1px solid #fff3; }
.ph-cam-bottom { flex: none; height: 150px; background: #000c; display: flex; flex-direction: column; align-items: center; gap: 12px; padding-top: 10px; }
.ph-cam-modes { display: flex; gap: 18px; font: 600 12px inherit; letter-spacing: .08em; text-transform: uppercase; }
.ph-cam-modes button { border: 0; background: none; color: #fff9; font: inherit; cursor: pointer; } .ph-cam-modes button[aria-pressed="true"] { color: #ffd60a; }
.ph-cam-row { display: flex; align-items: center; justify-content: space-between; width: 100%; padding: 0 30px; box-sizing: border-box; }
.ph-shutter { width: 66px; height: 66px; border-radius: 50%; border: 4px solid #fff; background: #fff; box-shadow: inset 0 0 0 3px #000; cursor: pointer; }
.ph-shutter:active { transform: scale(.94); }
.ph-thumb { width: 44px; height: 44px; border-radius: 9px; border: 1.5px solid #fff8; background: #333 center/cover; cursor: pointer; padding: 0; }
.ph-flip { width: 44px; height: 44px; border-radius: 50%; border: 0; background: #ffffff2b; color: #fff; cursor: pointer; display: grid; place-items: center; }
.ph-flash { position: fixed; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 40; transition: opacity .35s; }
.ph-flash.ph-on { opacity: .85; transition: none; }
.ph-gallery { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; }
.ph-gallery img { width: 100%; aspect-ratio: 1; object-fit: cover; display: block; }
.ph-photo-full { width: 100%; display: block; }
/* Music */
.ph-music { flex: 1; display: flex; flex-direction: column; align-items: center; padding: 64px 22px 30px; color: #fff; background: linear-gradient(180deg, #7a2f3b, #2b1220 55%, #120a10); text-align: center; }
.ph-art { width: 196px; height: 196px; border-radius: 16px; box-shadow: 0 18px 36px #0009; display: grid; place-items: center; font: 800 italic 26px/1 "Avenir Next Condensed", "Arial Narrow", sans-serif; text-transform: uppercase; background: linear-gradient(135deg, #ff6d85, #6c2bd9); }
.ph-music h3 { margin: 22px 0 2px; font-size: 19px; } .ph-music p { margin: 0; color: #fff9; font-size: 13px; }
.ph-transport { display: flex; gap: 34px; margin: 22px 0 12px; align-items: center; }
.ph-transport button { border: 0; background: none; color: #fff; cursor: pointer; font-size: 30px; line-height: 1; }
.ph-stations { width: 100%; display: flex; flex-direction: column; gap: 6px; margin-top: 8px; }
.ph-stations button { border: 0; border-radius: 12px; padding: 10px 12px; background: #ffffff1c; color: #fff; text-align: left; font: inherit; cursor: pointer; display: flex; justify-content: space-between; }
.ph-stations button[aria-pressed="true"] { background: #ffffff3d; }
.ph-eq { display: inline-flex; gap: 2px; align-items: flex-end; height: 12px; } .ph-eq i { width: 3px; background: #ff9db0; animation: ph-eq .8s infinite ease-in-out alternate; } .ph-eq i:nth-child(2) { animation-delay: -.3s; } .ph-eq i:nth-child(3) { animation-delay: -.55s; }
@keyframes ph-eq { from { height: 2px; } to { height: 12px; } }
/* Clock */
.ph-clock { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #000; color: #fff; }
.ph-clock b { font-size: 64px; font-weight: 200; letter-spacing: -.03em; } .ph-clock span { color: #8e8e93; }
.ph-dial-face { width: 200px; height: 200px; border-radius: 50%; position: relative; background: #1c1c1e; margin-bottom: 20px; box-shadow: inset 0 0 0 2px #2c2c2e; }
.ph-hand { position: absolute; left: 50%; bottom: 50%; width: 4px; margin-left: -2px; border-radius: 2px; background: #fff; transform-origin: 50% 100%; }
.ph-hand.ph-min { height: 78px; width: 3px; margin-left: -1.5px; } .ph-hand.ph-hr { height: 52px; }
/* Maps */
.ph-mapcanvas { display: block; width: 100%; height: auto; background: #20322d; }
/* Touch button */
.ph-touch { position: fixed; z-index: 23; top: calc(12px + var(--safe-t, 0px)); right: calc(12px + var(--safe-r, 0px)); width: 44px; height: 44px; border-radius: 12px; border: 1px solid #ffffff38; background: #172421e0; color: #f5f2e5; display: none; place-items: center; pointer-events: auto; padding: 0; box-shadow: 0 2px 8px #07110dbd; touch-action: manipulation; }
body.touch .ph-touch { display: grid; }
body.touch .ph-touch[hidden] { display: none; }
.ph-touch svg { width: 22px; height: 22px; }
.ph-touch .ph-badge { top: -6px; right: -6px; }
/* On a touch screen the same button puts the phone away, and the home bar is as tall as a thumb. */
.ph-out .ph-touch { z-index: 26; background: #172421; }
.ph-out .ph-touch > * { display: none; }
.ph-out .ph-touch::before { content: "×"; font: 500 30px/1 system-ui, sans-serif; }
body.touch .ph-homebar::after { content: ""; position: absolute; inset: -34px -50px -7px; }
/* The web browser's own bar ends in Done, which goes home too, so there the home bar keeps to itself. */
body.touch .ph-screen:has(.ph-toolbar) .ph-homebar::after { inset: -6px -50px -7px; }
body.touch .ph-toolbar { height: 64px; padding-bottom: 20px; box-sizing: border-box; }
body.touch .ph-toolbar button { min-width: 64px; min-height: 44px; }
body.touch .gra-tabs button { min-height: 44px; padding-inline: 14px; }
body.touch .ph-transport { gap: 14px; margin: 14px 0 8px; } body.touch .ph-transport button { min-width: 56px; min-height: 48px; }
/* Turned sideways with the real phone */
body.touch .ph-side :is(.ph-toolbar, .gra-tabs, .ph-transport) button { min-height: 50px; } /* sideways the phone is drawn a tenth smaller */
body.touch .ph-side .ph-toolbar { height: 70px; }
.ph-side .ph-device { border-radius: 40px; }
.ph-side .ph-screen { border-radius: 30px; }
.ph-side .ph-fp { display: none !important; }
.ph-side .ph-status { height: 30px; padding-top: 2px; }
.ph-side .ph-island { top: 5px; height: 21px; }
.ph-side .ph-home { padding: 34px 20px 0; }
.ph-side .ph-widget { margin-bottom: 12px; padding-block: 8px; }
.ph-side .ph-grid { grid-template-columns: repeat(7, 1fr); gap: 10px 8px; }
.ph-side .ph-dots { display: none; }
.ph-side .ph-dock { height: 72px; bottom: 16px; border-radius: 24px; }
.ph-side .ph-appbar { padding-top: 30px; }
.ph-side .ph-urlbar { padding-top: 30px; }
.ph-side .ph-mapcanvas { width: auto; max-width: 100%; margin: 0 auto; }
.ph-hint { position: fixed; z-index: 23; left: 50%; bottom: calc(14px + var(--safe-b, 0px)); transform: translateX(-50%); padding: 6px 12px; border-radius: 8px; background: #142720ed; color: #fff4dc; font: 600 12px/1.3 var(--sans, sans-serif); border: 1px solid #d0c59e80; pointer-events: none; opacity: 0; transition: opacity .3s; }
.ph-hint.ph-show { opacity: 1; }
/* Full-screen camera: the view is the photo; the phone steps aside */
.ph-root.ph-camera-full .ph-device { transform: translate(6%, 112%) rotate(6deg) scale(.94); opacity: 0; }
.ph-full { position: fixed; inset: 0; z-index: 25; pointer-events: none; display: none; font: 14px/1.3 -apple-system, BlinkMacSystemFont, Inter, "Segoe UI", Helvetica, Arial, sans-serif; color: #fff; }
.ph-full.ph-on { display: block; }
.ph-full .ph-cam { position: absolute; inset: 0; pointer-events: auto; display: flex; flex-direction: column; }
.ph-full .ph-cam-top { height: calc(58px + var(--safe-t, 0px)); background: linear-gradient(#000b, #0000); display: flex; align-items: center; justify-content: center; gap: 16px; font: 600 12px inherit; letter-spacing: .08em; text-transform: uppercase; }
.ph-full .ph-cam-top b { color: #ffd60a; font-weight: 700; }
.ph-full .ph-cam-view { flex: 1; cursor: grab; box-shadow: none; margin: 0 6%; }
.ph-full .ph-cam-view:active { cursor: grabbing; }
.ph-full .ph-cam-view::before, .ph-full .ph-cam-view::after { border-color: #ffffff38; }
.ph-full .ph-cam-bottom { height: calc(150px + var(--safe-b, 0px)); background: linear-gradient(#0000, #000c 70%); justify-content: flex-end; padding: 0 0 calc(22px + var(--safe-b, 0px)); box-sizing: border-box; }
.ph-full .ph-cam-row { max-width: 420px; }
.ph-full .ph-focus { outline-color: #ffd60a !important; border-radius: 50%; }
.ph-fade { position: fixed; inset: 0; z-index: 39; background: #050607; opacity: 0; pointer-events: none; transition: opacity .7s ease; display: grid; place-items: center; color: #f4e9c8; font: 600 18px/1.3 Georgia, serif; letter-spacing: .04em; }
.ph-fade.ph-on { opacity: 1; pointer-events: auto; }
/* First-person: the player's own hand holds the phone */
.ph-fp { position: absolute; pointer-events: none; display: none; overflow: visible; }
.ph-root.ph-firstperson .ph-fp { display: block; }
.ph-fp-back { left: 150px; top: 330px; width: 300px; height: 520px; z-index: -1; }
.ph-fp-front { left: -40px; top: 230px; width: 420px; height: 620px; z-index: 2; }
.ph-root:not(.ph-open) .ph-fp { opacity: 0; }
.ph-fp { transition: opacity .3s; }
.ph-compose { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 8px; padding: 8px 10px 26px; background: rgba(246, 246, 248, .96); border-top: 1px solid #d9d9de; }
.ph-compose-input { flex: 1; min-width: 0; border: 1px solid #c7c7cc; border-radius: 18px; padding: 8px 12px; font: 15px inherit; background: #fff; color: #111; pointer-events: auto; }
.ph-compose-send { width: 34px; height: 34px; border-radius: 50%; border: 0; background: #0a7cff; color: #fff; font: 700 18px/1 inherit; cursor: pointer; }
.ph-compose-send:disabled { opacity: .5; }
.ph-compose-status { display: block; padding: 4px 14px 70px; color: #8a8a8e; font-size: 12px; min-height: 16px; }
.ph-fp-canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
body.touch .ph-cam-modes { gap: 4px; } body.touch .ph-cam-modes button { min-width: 72px; min-height: 44px; }
/* Camera: the game HUD steps aside so the frame is clean, like a real camera app */
body.ph-camera-on #roam-hud { opacity: 0; transition: opacity .25s; }
body.ph-camera-on .nh > .nh-btn, body.ph-camera-on .ph-meter { opacity: 0; pointer-events: none; transition: opacity .25s; }
.ph-meter { position: fixed; left: 50%; bottom: calc(22px + var(--safe-b, 0px)); transform: translateX(-50%); z-index: 23; pointer-events: none;
  display: grid; grid-template-columns: auto auto; gap: 2px 14px; align-items: baseline; padding: 10px 16px 11px; border-radius: 12px;
  background: rgba(14, 14, 12, .78); color: #f6efd9; font: 13px/1.25 -apple-system, BlinkMacSystemFont, Inter, "Segoe UI", Helvetica, Arial, sans-serif;
  box-shadow: 0 6px 22px rgba(0, 0, 0, .35); border-top: 3px solid #f3c41c; min-width: 250px; }
.ph-meter[hidden] { display: none; }
.ph-meter b { grid-column: 1 / -1; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: #f3c41c; }
.ph-meter strong { font: 700 24px/1 ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: #ffe27a; }
.ph-meter span { text-align: right; opacity: .9; }
.ph-meter small { grid-column: 1 / -1; opacity: .7; font-size: 11.5px; }
@media (max-width: 700px) and (orientation: portrait) {
  .ph-holder { right: 50%; transform-origin: 50% 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .ph-device, .ph-banner, .ph-island { transition: none; }
  .ph-page { animation: none; }
}
`;
